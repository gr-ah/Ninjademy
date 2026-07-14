import { NextResponse, after } from "next/server";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { authGameplayRequest } from "@/lib/api-auth";
import { answerRateLimit } from "@/lib/rate-limit";
import { sendLevelUpPush, sendBlackBeltAchievedPush } from "@/lib/push";
import { getSession } from "@/lib/queries/sessions";
import { getQuestion, getAnswerRecord, recordAnswer, countAnsweredInSession, countCorrectInSession, getCurrentStreak } from "@/lib/queries/answers";
import { streakMultiplier } from "@/lib/streak";
import { getSubjectLevel, upsertSubjectLevel } from "@/lib/queries/subject-levels";
import { getQuestionsPerLevel, PASS_THRESHOLD, getBeltIndexForLevel, CHUNK_SIZE } from "@/lib/belts";
import { getAnthropicClient, AI_MODEL } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase-admin";
import { normalizeAnswer } from "@/lib/normalize-answer";

const XP_PER_CORRECT = 10;
const XP_LEVELUP_BONUS = 25;
const BLACK_BELT_INDEX = 9; // BELTS.length - 1 in lib/belts.ts

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  firstAttemptsAnswered: number;
  levelComplete: boolean;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  const auth = await authGameplayRequest(request);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  const { success: rateLimitOk } = await answerRateLimit.limit(userId);
  if (!rateLimitOk) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Rate limit exceeded" },
      { status: 429 }
    );
  }

  let body: { questionId?: string; answer?: string; powerUp?: "double_xp" | "skip_wrong" };
  try {
    body = await request.json() as { questionId?: string; answer?: string; powerUp?: "double_xp" | "skip_wrong" };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { questionId, answer, powerUp } = body;
  if (!questionId || answer === undefined || answer === null) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing questionId or answer" },
      { status: 400 }
    );
  }

  const session = await getSession(supabase, sessionId);

  if (!session || session.user_id !== userId) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Session not found" },
      { status: 404 }
    );
  }

  // Fetch question, subject level, and this session's existing answer record in parallel
  const [question, subjectLevel, existing] = await Promise.all([
    getQuestion(supabase, questionId, userId),
    getSubjectLevel(supabase, userId, session.subject as Subject),
    getAnswerRecord(supabase, sessionId, questionId),
  ]);

  if (!question) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Question not found" },
      { status: 404 }
    );
  }

  // Replay guard — a question already answered *correctly* this session can't
  // be resubmitted for more XP; replay the stored result rather than re-grade.
  // A question already answered *incorrectly* is a requeue-after-wrong retry
  // (see requeueCurrent in lib/store/session-store.ts), not a replay — it
  // falls through to be re-graded fresh below (session_questions has one row
  // per question, updated in place by recordAnswer), so a corrected retry
  // isn't stuck showing "Incorrect" forever. Either way XP is withheld below
  // via isRetry, so resubmitting can't be used to farm it.
  if (existing?.answered_at && existing.correct) {
    const firstAttemptsAnswered = await countAnsweredInSession(supabase, sessionId);
    return NextResponse.json<ApiResponse<AnswerResult>>({
      data: {
        correct: true,
        explanation: question.explanation ?? null,
        xpEarned: 0,
        newXp: subjectLevel?.xp ?? 0,
        newLevel: subjectLevel?.level ?? 1,
        leveledUp: false,
        firstAttemptsAnswered,
        levelComplete: firstAttemptsAnswered >= getQuestionsPerLevel(subjectLevel?.level ?? 1),
      },
      error: null,
    });
  }
  const isRetry = !!existing?.answered_at;

  // Timing guard — reject answers submitted faster than a human can read the question
  const MIN_ANSWER_MS = 1500;
  if (existing?.served_at) {
    const elapsed = Date.now() - new Date(existing.served_at).getTime();
    if (elapsed < MIN_ANSWER_MS) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "Answer submitted too fast" },
        { status: 429 }
      );
    }
  }

  const acceptedAnswers = [question.answer, ...(question.answer_alternatives ?? [])];
  const submittedNormalized = normalizeAnswer(String(answer));
  const correct = acceptedAnswers.some(
    (accepted) => normalizeAnswer(accepted) === submittedNormalized
  );

  // do not award XP if the answer failed to record
  const { error: recordError } = await recordAnswer(sessionId, questionId, answer, correct);

  if (recordError) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Failed to record answer" },
      { status: 500 }
    );
  }

  const currentXp = subjectLevel?.xp ?? 0;
  const currentLevel = subjectLevel?.level ?? 1;

  // Streak multiplier is computed server-side from recorded answers so it can't be
  // spoofed by the client. firstAttemptsAnswered drives level completion below.
  const [firstAttemptsAnswered, streak] = await Promise.all([
    countAnsweredInSession(supabase, sessionId),
    correct ? getCurrentStreak(supabase, sessionId) : Promise.resolve(0),
  ]);

  // "Double XP" power-up — only ever offered client-side before a boss question
  // (every CHUNK_SIZE-th first attempt), but re-derived here rather than trusted
  // from the client so a claimed power-up on a non-boss question is a no-op.
  const bossEligible = firstAttemptsAnswered % CHUNK_SIZE === 0;
  const powerUpMultiplier = bossEligible && powerUp === "double_xp" ? 2 : 1;
  let xpEarned = correct && !isRetry ? Math.round(XP_PER_CORRECT * streakMultiplier(streak) * powerUpMultiplier) : 0;
  let newXp = currentXp + xpEarned;
  let newLevel = currentLevel;
  let leveledUp = false;

  const questionsPerLevel = getQuestionsPerLevel(currentLevel);
  const levelComplete = firstAttemptsAnswered >= questionsPerLevel;

  if (levelComplete) {
    const correctCount = await countCorrectInSession(supabase, sessionId);
    if (correctCount / questionsPerLevel >= PASS_THRESHOLD) {
      newLevel = currentLevel + 1;
      xpEarned += XP_LEVELUP_BONUS;
      newXp += XP_LEVELUP_BONUS;
      leveledUp = true;
    }
  }

  const { error: levelError } = await upsertSubjectLevel(
    userId, session.subject as Subject, newLevel, newXp
  );

  if (levelError) {
    console.error("subject_levels upsert failed:", levelError.message);
  }

  if (xpEarned > 0) {
    after(() => supabase.rpc("increment_session_xp", { p_session_id: sessionId, p_xp_delta: xpEarned }));
  }

  if (leveledUp) {
    after(() => sendLevelUpPush(userId, session.subject as Subject, newLevel));

    const newBeltIndex = getBeltIndexForLevel(newLevel);
    const beltCrossed = newBeltIndex > getBeltIndexForLevel(currentLevel);

    if (beltCrossed) {
      after(async () => {
        const { error } = await createAdminClient()
          .from("belt_achievements")
          .upsert(
            { user_id: userId, subject: session.subject, belt_index: newBeltIndex },
            { onConflict: "user_id,subject,belt_index", ignoreDuplicates: true }
          );
        if (error) console.error("belt_achievements upsert failed:", error.message);
      });
    }

    const justReachedBlackBelt =
      getBeltIndexForLevel(newLevel) === BLACK_BELT_INDEX &&
      getBeltIndexForLevel(currentLevel) < BLACK_BELT_INDEX;

    if (justReachedBlackBelt) {
      after(async () => {
        const { error } = await createAdminClient()
          .from("black_belt_achievements")
          .upsert(
            { user_id: userId, subject: session.subject },
            { onConflict: "user_id,subject", ignoreDuplicates: true }
          );
        if (error) console.error("black_belt_achievements upsert failed:", error.message);
        else await sendBlackBeltAchievedPush(userId, session.subject as Subject);
      });
    }
  }

  // Generate and cache explanation when DB has none
  let explanation = question.explanation ?? null;
  if (!explanation) {
    try {
      const wrongContext = !correct
        ? `The student answered: "${answer}"\n\nExplain why their answer is wrong and why "${question.answer}" is correct.`
        : `Explain why "${question.answer}" is the correct answer.`;
      const msg = await getAnthropicClient().messages.create({
        model: AI_MODEL,
        max_tokens: 200,
        messages: [
          {
            role: "user",
            content: `You help young students (grades K–7). Answer in 1–3 short, friendly sentences.\n\nQuestion: ${question.prompt}\nCorrect answer: ${question.answer}\n\n${wrongContext}`,
          },
        ],
      });
      const generated = msg.content[0]?.type === "text" ? msg.content[0].text.trim() : null;
      if (generated) {
        explanation = generated;
        after(async () => {
          await createAdminClient().from("questions").update({ explanation: generated }).eq("id", questionId);
        });
      }
    } catch (err) {
      console.error("AI explanation failed:", err);
    }
  }

  return NextResponse.json<ApiResponse<AnswerResult>>({
    data: {
      correct,
      explanation,
      xpEarned,
      newXp,
      newLevel,
      leveledUp,
      firstAttemptsAnswered,
      levelComplete,
    },
    error: null,
  });
}

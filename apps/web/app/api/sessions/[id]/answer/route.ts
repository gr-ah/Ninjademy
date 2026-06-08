import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { ApiResponse } from "@kol/types";

const XP_PER_CORRECT = 10;
const XP_LEVELUP_BONUS = 25;
const CONSECUTIVE_TO_LEVEL = 3;

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
  consecutiveCorrect: number;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  let body: { questionId?: string; answer?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { questionId, answer } = body;
  if (!questionId || answer === undefined || answer === null) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing questionId or answer" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const user = await getUser();
  if (!user) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { data: session } = await supabase
    .from("game_sessions")
    .select("subject, user_id, ended_at")
    .eq("id", sessionId)
    .single();

  if (!session || session.user_id !== user.id) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Session not found" },
      { status: 404 }
    );
  }

  // Fetch question, subject level, and replay guard in parallel
  const [
    { data: question },
    { data: subjectLevel },
    { data: existing },
  ] = await Promise.all([
    supabase
      .from("questions")
      .select("answer, explanation, level")
      .eq("id", questionId)
      .single(),
    supabase
      .from("subject_levels")
      .select("xp, level, consecutive_correct")
      .eq("user_id", user.id)
      .eq("subject", session.subject)
      .single(),
    supabase
      .from("session_questions")
      .select("answered_at, correct")
      .eq("session_id", sessionId)
      .eq("question_id", questionId)
      .single(),
  ]);

  if (!question) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Question not found" },
      { status: 404 }
    );
  }

  // Replay guard — re-queued questions return the stored result with no XP
  if (existing?.answered_at) {
    return NextResponse.json<ApiResponse<AnswerResult>>({
      data: {
        correct: existing.correct ?? false,
        explanation: question.explanation ?? null,
        xpEarned: 0,
        newXp: subjectLevel?.xp ?? 0,
        newLevel: subjectLevel?.level ?? 1,
        leveledUp: false,
        consecutiveCorrect: subjectLevel?.consecutive_correct ?? 0,
      },
      error: null,
    });
  }

  const correct =
    String(answer).trim().toLowerCase() ===
    String(question.answer).trim().toLowerCase();

  // Fix 1: check update error — do not award XP if the answer failed to record
  const { error: recordError } = await supabase
    .from("session_questions")
    .update({ answer, correct, answered_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .eq("question_id", questionId);

  if (recordError) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Failed to record answer" },
      { status: 500 }
    );
  }

  const currentXp = subjectLevel?.xp ?? 0;
  const currentLevel = subjectLevel?.level ?? 1;
  const currentConsecutive = subjectLevel?.consecutive_correct ?? 0;

  let xpEarned = 0;
  let newXp = currentXp;
  let newLevel = currentLevel;
  let newConsecutiveCorrect = currentConsecutive;
  let leveledUp = false;

  if (correct) {
    xpEarned = XP_PER_CORRECT;
    newXp = currentXp + xpEarned;

    if (question.level === currentLevel) {
      newConsecutiveCorrect = currentConsecutive + 1;

      if (newConsecutiveCorrect >= CONSECUTIVE_TO_LEVEL) {
        newLevel = currentLevel + 1;
        newConsecutiveCorrect = 0;
        xpEarned += XP_LEVELUP_BONUS;
        newXp += XP_LEVELUP_BONUS;
        leveledUp = true;
      }
    }
  } else {
    newConsecutiveCorrect = 0;
  }

  const { error: levelError } = await supabase
    .from("subject_levels")
    .upsert(
      { user_id: user.id, subject: session.subject, level: newLevel, xp: newXp, consecutive_correct: newConsecutiveCorrect },
      { onConflict: "user_id,subject" }
    );

  if (levelError) {
    console.error("subject_levels upsert failed:", levelError.message);
  }

  return NextResponse.json<ApiResponse<AnswerResult>>({
    data: {
      correct,
      explanation: question.explanation ?? null,
      xpEarned,
      newXp,
      newLevel,
      leveledUp,
      consecutiveCorrect: newConsecutiveCorrect,
    },
    error: null,
  });
}

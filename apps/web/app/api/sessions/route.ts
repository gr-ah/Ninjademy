import { NextResponse } from "next/server";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { selectAdaptiveQuestions, type ClientQuestion } from "@/lib/questions";
import { SUBJECTS } from "@/lib/subject-config";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { getEntitlement, getHintsDisabled } from "@/lib/queries/users";
import { canAccessLevel } from "@/lib/entitlements";
import { getBeltDifficulty, getQuestionsPerLevel, PASS_THRESHOLD } from "@/lib/belts";
import {
  getOpenSession,
  getUnansweredSessionQuestions,
  closeSession,
  createSession,
  insertSessionQuestions,
  getLastCompletedSession,
  getWrongQuestionsFromSession,
} from "@/lib/queries/sessions";
import { countCorrectInSession } from "@/lib/queries/answers";
import { generateRemedialQuestions } from "@/lib/ai-questions";

interface SessionResponse {
  sessionId: string;
  questions: ClientQuestion[];
  currentLevel: number;
  currentXp: number;
  firstAttemptsAnswered: number;
  hintsDisabled: boolean;
}

export async function POST(req: Request) {
  const auth = await authRequest(req);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  let body: { subject?: string };
  try {
    body = await req.json() as { subject?: string };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { subject } = body;
  if (!subject || !SUBJECTS.includes(subject as Subject)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid subject" },
      { status: 400 }
    );
  }

  const [subjectLevel, openSession, hintsDisabled] = await Promise.all([
    getSubjectLevel(supabase, userId, subject as Subject),
    getOpenSession(supabase, userId, subject as Subject),
    getHintsDisabled(supabase, userId),
  ]);

  const currentLevel = subjectLevel?.level ?? 1;
  const currentXp = subjectLevel?.xp ?? 0;

  let sessionId: string;
  let questions: ClientQuestion[];
  let firstAttemptsAnswered = 0;

  if (openSession) {
    questions = await getUnansweredSessionQuestions(supabase, openSession.id);
    sessionId = openSession.id;

    // All answered but not closed — close it and start fresh
    if (!questions.length) {
      await closeSession(supabase, openSession.id, userId).catch(() => {});
      sessionId = "";
    } else {
      // How many have already been answered in this resumed session
      firstAttemptsAnswered = getQuestionsPerLevel(currentLevel) - questions.length;
    }
  }

  if (!openSession?.id || !sessionId!) {
    const entitlement = await getEntitlement(supabase, userId);
    if (!canAccessLevel(entitlement, subject as Subject, currentLevel)) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "PAYWALL_REQUIRED" },
        { status: 402 }
      );
    }

    // Pass belt difficulty (1–11) so question selection stays within the right pool
    const beltDifficulty = getBeltDifficulty(currentLevel);

    // Generate remedial questions when the previous session was failed
    let remedialQuestions: ClientQuestion[] = [];
    try {
      const lastSession = await getLastCompletedSession(supabase, userId, subject as Subject);
      if (lastSession) {
        const [correctCount, wrongQuestions] = await Promise.all([
          countCorrectInSession(supabase, lastSession.id),
          getWrongQuestionsFromSession(supabase, lastSession.id, userId),
        ]);
        if (wrongQuestions.length >= 2 && correctCount / getQuestionsPerLevel(currentLevel) < PASS_THRESHOLD) {
          remedialQuestions = await generateRemedialQuestions(
            subject as Subject,
            beltDifficulty,
            wrongQuestions
          );
        }
      }
    } catch (err) {
      console.error("Adaptive generation failed, continuing without remedial questions:", err);
    }

    const adaptiveCount = getQuestionsPerLevel(currentLevel) - remedialQuestions.length;
    questions = await selectAdaptiveQuestions(supabase, subject as Subject, beltDifficulty, adaptiveCount);
    questions = [...questions, ...remedialQuestions];

    if (!questions.length) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "No questions available for this subject" },
        { status: 404 }
      );
    }

    const session = await createSession(supabase, userId, subject as Subject);

    if (!session) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "Failed to create session" },
        { status: 500 }
      );
    }

    sessionId = session.id;
    firstAttemptsAnswered = 0;
    await insertSessionQuestions(sessionId, questions);
  }

  return NextResponse.json<ApiResponse<SessionResponse>>({
    data: { sessionId: sessionId!, questions: questions!, currentLevel, currentXp, firstAttemptsAnswered, hintsDisabled },
    error: null,
  });
}

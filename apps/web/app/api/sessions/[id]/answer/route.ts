import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { ApiResponse } from "@kol/types";

const XP_PER_CORRECT = 10;

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
  xpEarned: number;
  newXp: number;
  newLevel: number;
  leveledUp: boolean;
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

  // Verify session ownership and get subject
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

  // Fetch correct answer and explanation
  const { data: question } = await supabase
    .from("questions")
    .select("answer, explanation")
    .eq("id", questionId)
    .single();

  if (!question) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Question not found" },
      { status: 404 }
    );
  }

  // Replay guard
  const { data: existing } = await supabase
    .from("session_questions")
    .select("answered_at")
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .single();

  if (existing?.answered_at) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Question already answered" },
      { status: 409 }
    );
  }

  const correct =
    String(answer).trim().toLowerCase() ===
    String(question.answer).trim().toLowerCase();

  // Record the answer
  await supabase
    .from("session_questions")
    .update({ answer, correct, answered_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .eq("question_id", questionId);

  // Award XP
  let xpEarned = 0;
  let newXp = 0;
  let newLevel = 1;
  let leveledUp = false;

  const { data: subjectLevel } = await supabase
    .from("subject_levels")
    .select("xp, level")
    .eq("user_id", user.id)
    .eq("subject", session.subject)
    .single();

  if (subjectLevel) {
    if (correct) {
      xpEarned = XP_PER_CORRECT;
      newXp = subjectLevel.xp + xpEarned;
      newLevel = Math.floor(newXp / 100) + 1;
      leveledUp = newLevel > subjectLevel.level;

      await supabase
        .from("subject_levels")
        .update({ xp: newXp, level: newLevel })
        .eq("user_id", user.id)
        .eq("subject", session.subject);
    } else {
      newXp = subjectLevel.xp;
      newLevel = subjectLevel.level;
    }
  }

  return NextResponse.json<ApiResponse<AnswerResult>>({
    data: {
      correct,
      explanation: question.explanation ?? null,
      xpEarned,
      newXp,
      newLevel,
      leveledUp,
    },
    error: null,
  });
}

import { NextResponse } from "next/server";
import type { ApiResponse, Subject } from "@kol/types";
import { authRequest } from "@/lib/api-auth";
import { selectAdaptiveQuestions, type ClientQuestion } from "@/lib/questions";
import { SUBJECTS } from "@/lib/subject-config";

interface SessionResponse {
  sessionId: string;
  questions: ClientQuestion[];
  currentLevel: number;
  currentXp: number;
  consecutiveCorrect: number;
}

export async function POST(req: Request) {
  let body: { subject?: string };
  try {
    body = await req.json();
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

  const auth = await authRequest(req);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  const [{ data: subjectLevel }, { data: openSession }] = await Promise.all([
    supabase
      .from("subject_levels")
      .select("level, xp, consecutive_correct")
      .eq("user_id", userId)
      .eq("subject", subject)
      .single(),
    supabase
      .from("game_sessions")
      .select("id")
      .eq("user_id", userId)
      .eq("subject", subject)
      .is("ended_at", null)
      .order("started_at", { ascending: false })
      .limit(1)
      .single(),
  ]);

  const currentLevel = subjectLevel?.level ?? 1;
  const currentXp = subjectLevel?.xp ?? 0;
  const consecutiveCorrect = subjectLevel?.consecutive_correct ?? 0;

  let sessionId: string;
  let questions: ClientQuestion[];

  if (openSession) {
    const { data: rows } = await supabase
      .from("session_questions")
      .select("questions!inner(id, type, prompt, options)")
      .eq("session_id", openSession.id)
      .is("answered_at", null)
      .order("position", { ascending: true, nullsFirst: false });

    questions = (rows ?? []).map(
      (r) => (r as unknown as { questions: ClientQuestion }).questions
    );
    sessionId = openSession.id;

    // All answered but not closed — close it and start fresh
    if (!questions.length) {
      await supabase
        .from("game_sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", openSession.id);
      sessionId = "";
    }
  }

  if (!openSession?.id || !sessionId!) {
    questions = await selectAdaptiveQuestions(supabase, subject as Subject, currentLevel, 20);

    if (!questions.length) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "No questions available for this subject" },
        { status: 404 }
      );
    }

    const { data: session, error: sessionError } = await supabase
      .from("game_sessions")
      .insert({ user_id: userId, subject })
      .select("id")
      .single();

    if (sessionError || !session) {
      return NextResponse.json<ApiResponse<null>>(
        { data: null, error: "Failed to create session" },
        { status: 500 }
      );
    }

    sessionId = session.id;
    await supabase.from("session_questions").insert(
      questions.map((q, i) => ({
        session_id: sessionId,
        question_id: q.id,
        position: i,
      }))
    );
  }

  return NextResponse.json<ApiResponse<SessionResponse>>({
    data: { sessionId: sessionId!, questions: questions!, currentLevel, currentXp, consecutiveCorrect },
    error: null,
  });
}

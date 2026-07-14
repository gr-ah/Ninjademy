import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase-admin";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type QuestionRow = {
  prompt: string;
  answer: string;
  answer_alternatives: string[] | null;
  explanation: string | null;
  level: number;
};
type AnswerRecord = { answered_at: string | null; correct: boolean | null; served_at: string | null };

export async function getQuestion(
  supabase: DBClient,
  questionId: string,
  userId: string
): Promise<QuestionRow | null> {
  // answer/explanation are locked to a RPC that verifies the caller was
  // actually served this question (see 049_lock_down_questions_answer_columns.sql).
  // p_user_id is only trusted when called via the service-role admin client
  // (delegate/play-as-child mode) — see 056_fix_delegate_question_rpcs.sql.
  const { data } = await supabase
    .rpc("get_question_detail", { p_question_id: questionId, p_user_id: userId })
    .single();
  return data as QuestionRow | null;
}

export async function getAnswerRecord(
  supabase: DBClient,
  sessionId: string,
  questionId: string
): Promise<AnswerRecord | null> {
  const { data } = await supabase
    .from("session_questions")
    .select("answered_at, correct, served_at")
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .single();
  return data as AnswerRecord | null;
}

// Grading is only ever written by server code that already checked the
// submitted answer — direct client writes are locked out (see
// 051_lock_down_session_questions_writes.sql). Caller must have already
// verified sessionId belongs to the caller's own user_id.
export async function recordAnswer(
  sessionId: string,
  questionId: string,
  answer: string,
  correct: boolean
) {
  const { error } = await createAdminClient()
    .from("session_questions")
    .update({ answer, correct, answered_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .eq("question_id", questionId);
  return { error };
}

export async function countAnsweredInSession(
  supabase: DBClient,
  sessionId: string
): Promise<number> {
  const { count } = await supabase
    .from("session_questions")
    .select("*", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .not("answered_at", "is", null);
  return count ?? 0;
}

export async function countCorrectInSession(
  supabase: DBClient,
  sessionId: string
): Promise<number> {
  const { count } = await supabase
    .from("session_questions")
    .select("*", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .eq("correct", true);
  return count ?? 0;
}

// Trailing run of correct answers, newest first — the just-recorded answer is the
// most recent, so the returned streak includes it.
export async function getCurrentStreak(
  supabase: DBClient,
  sessionId: string
): Promise<number> {
  const { data } = await supabase
    .from("session_questions")
    .select("correct, answered_at")
    .eq("session_id", sessionId)
    .not("answered_at", "is", null)
    .order("answered_at", { ascending: false });
  if (!data) return 0;
  let streak = 0;
  for (const row of data as { correct: boolean | null }[]) {
    if (!row.correct) break;
    streak++;
  }
  return streak;
}

type FullQuestionRow = { prompt: string; options: string[] | null; answer: string; explanation: string | null; hint: string | null; level: number };

export async function getFullQuestion(
  supabase: DBClient,
  questionId: string,
  userId: string
): Promise<FullQuestionRow | null> {
  const { data } = await supabase
    .rpc("get_question_detail", { p_question_id: questionId, p_user_id: userId })
    .single();
  return data as FullQuestionRow | null;
}

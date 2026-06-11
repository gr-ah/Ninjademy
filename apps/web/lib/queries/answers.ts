import type { SupabaseClient } from "@supabase/supabase-js";

export async function getQuestion(
  supabase: SupabaseClient,
  questionId: string
) {
  const { data } = await supabase
    .from("questions")
    .select("answer, explanation, level")
    .eq("id", questionId)
    .single();
  return data;
}

export async function getAnswerRecord(
  supabase: SupabaseClient,
  sessionId: string,
  questionId: string
) {
  const { data } = await supabase
    .from("session_questions")
    .select("answered_at, correct")
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .single();
  return data;
}

export async function recordAnswer(
  supabase: SupabaseClient,
  sessionId: string,
  questionId: string,
  answer: string,
  correct: boolean
) {
  const { error } = await supabase
    .from("session_questions")
    .update({ answer, correct, answered_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .eq("question_id", questionId);
  return { error };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@kol/types";
import type { ClientQuestion } from "@/lib/questions";

export async function getOpenSession(
  supabase: SupabaseClient,
  userId: string,
  subject: Subject
) {
  const { data } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("subject", subject)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .single();
  return data;
}

export async function getOpenSessions(
  supabase: SupabaseClient,
  userId: string
) {
  const { data } = await supabase
    .from("game_sessions")
    .select("id, subject, started_at")
    .eq("user_id", userId)
    .is("ended_at", null)
    .order("started_at", { ascending: false });
  return data ?? [];
}

export async function getSession(
  supabase: SupabaseClient,
  sessionId: string
) {
  const { data } = await supabase
    .from("game_sessions")
    .select("subject, user_id, ended_at")
    .eq("id", sessionId)
    .single();
  return data;
}

export async function createSession(
  supabase: SupabaseClient,
  userId: string,
  subject: Subject
) {
  const { data } = await supabase
    .from("game_sessions")
    .insert({ user_id: userId, subject })
    .select("id")
    .single();
  return data;
}

export async function closeSession(
  supabase: SupabaseClient,
  sessionId: string
) {
  await supabase
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId)
    .is("ended_at", null);
}

export async function getUnansweredSessionQuestions(
  supabase: SupabaseClient,
  sessionId: string
): Promise<ClientQuestion[]> {
  const { data: rows } = await supabase
    .from("session_questions")
    .select("questions!inner(id, type, prompt, options)")
    .eq("session_id", sessionId)
    .is("answered_at", null)
    .order("position", { ascending: true, nullsFirst: false });
  return (rows ?? []).map(
    (r) => (r as unknown as { questions: ClientQuestion }).questions
  );
}

export async function insertSessionQuestions(
  supabase: SupabaseClient,
  sessionId: string,
  questions: ClientQuestion[]
) {
  await supabase.from("session_questions").insert(
    questions.map((q, i) => ({
      session_id: sessionId,
      question_id: q.id,
      position: i,
    }))
  );
}

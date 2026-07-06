import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@ninjademy/types";
import type { ClientQuestion } from "@/lib/questions";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type OpenSessionRow = { id: string };
type OpenSessionsRow = { id: string; subject: Subject; started_at: string };
type SessionRow = { subject: string; user_id: string; ended_at: string | null };

export async function getOpenSession(
  supabase: DBClient,
  userId: string,
  subject: Subject
): Promise<OpenSessionRow | null> {
  const { data } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("subject", subject)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .single();
  return data as OpenSessionRow | null;
}

export async function getOpenSessions(
  supabase: DBClient,
  userId: string
): Promise<OpenSessionsRow[]> {
  const { data } = await supabase
    .from("game_sessions")
    .select("id, subject, started_at")
    .eq("user_id", userId)
    .is("ended_at", null)
    .order("started_at", { ascending: false });
  return (data ?? []) as OpenSessionsRow[];
}

// Mirrors get_daily_parent_reminder_targets' "not played today" check (UTC day).
export async function hasPlayedToday(
  supabase: DBClient,
  userId: string
): Promise<boolean> {
  const startOfToday = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("user_id", userId)
    .gte("started_at", startOfToday)
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export async function getSession(
  supabase: DBClient,
  sessionId: string
): Promise<SessionRow | null> {
  const { data } = await supabase
    .from("game_sessions")
    .select("subject, user_id, ended_at")
    .eq("id", sessionId)
    .single();
  return data as SessionRow | null;
}

export async function createSession(
  supabase: DBClient,
  userId: string,
  subject: Subject
): Promise<{ id: string } | null> {
  const { data } = await supabase
    .from("game_sessions")
    .insert({ user_id: userId, subject })
    .select("id")
    .single();
  return data as { id: string } | null;
}

export async function closeSession(
  supabase: DBClient,
  sessionId: string,
  userId: string
): Promise<void> {
  // Scope by user_id so this is safe even with the admin client (delegate mode),
  // where RLS would not otherwise constrain the row.
  const { error } = await supabase
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .is("ended_at", null);
  if (error) throw error;
}

export async function getUnansweredSessionQuestions(
  supabase: DBClient,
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

export async function getLastCompletedSession(
  supabase: DBClient,
  userId: string,
  subject: Subject
): Promise<{ id: string } | null> {
  const { data } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("subject", subject)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false })
    .limit(1)
    .single();
  return data as { id: string } | null;
}

export type WrongQuestion = { prompt: string; options: string[] | null; answer: string; level: number };

export async function getWrongQuestionsFromSession(
  supabase: DBClient,
  sessionId: string
): Promise<WrongQuestion[]> {
  const { data } = await supabase
    .from("session_questions")
    .select("questions!inner(prompt, options, answer, level)")
    .eq("session_id", sessionId)
    .eq("correct", false)
    .limit(5);
  return (data ?? []).map(
    (r) => (r as unknown as { questions: WrongQuestion }).questions
  );
}

export async function insertSessionQuestions(
  supabase: DBClient,
  sessionId: string,
  questions: ClientQuestion[]
) {
  const now = new Date().toISOString();
  await supabase.from("session_questions").insert(
    questions.map((q, i) => ({
      session_id: sessionId,
      question_id: q.id,
      position: i,
      served_at: now,
    }))
  );
}

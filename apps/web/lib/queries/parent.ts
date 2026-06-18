import type { SupabaseClient } from "@supabase/supabase-js";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

export type SessionHistoryRow = {
  id: string;
  subject: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  question_count: number;
  correct_count: number;
};

export type WeeklyAccuracyRow = {
  week_start: string;
  subject: string;
  accuracy: number;
};

type RpcResult<T> = { data: T | null; error: unknown };

export async function getChildSessionHistory(
  supabase: DBClient,
  childId: string,
  limit: number,
  offset: number
): Promise<SessionHistoryRow[]> {
  const { data } = (await supabase.rpc("get_child_session_history", {
    p_child_id: childId,
    p_limit: limit,
    p_offset: offset,
  })) as RpcResult<SessionHistoryRow[]>;
  return data ?? [];
}

export async function getChildWeeklyAccuracy(
  supabase: DBClient,
  childId: string
): Promise<WeeklyAccuracyRow[]> {
  const { data } = (await supabase.rpc("get_child_weekly_accuracy", {
    p_child_id: childId,
  })) as RpcResult<WeeklyAccuracyRow[]>;
  return data ?? [];
}

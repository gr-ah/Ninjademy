import type { SupabaseClient } from "@supabase/supabase-js";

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

export async function getChildSessionHistory(
  supabase: SupabaseClient,
  childId: string,
  limit: number,
  offset: number
): Promise<SessionHistoryRow[]> {
  const { data } = await supabase.rpc("get_child_session_history", {
    p_child_id: childId,
    p_limit: limit,
    p_offset: offset,
  });
  return (data ?? []) as SessionHistoryRow[];
}

export async function getChildWeeklyAccuracy(
  supabase: SupabaseClient,
  childId: string
): Promise<WeeklyAccuracyRow[]> {
  const { data } = await supabase.rpc("get_child_weekly_accuracy", {
    p_child_id: childId,
  });
  return (data ?? []) as WeeklyAccuracyRow[];
}

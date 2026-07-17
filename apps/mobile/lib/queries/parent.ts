import { supabase } from "@/lib/supabase";
import type { Subject } from "@ninjademy/types";

export type ChildRow = {
  id: string;
  name: string;
  email: string;
  paused: boolean;
  leaderboard_opt_out: boolean;
  hints_disabled: boolean;
};

export type SubjectLevelRow = {
  subject: Subject;
  level: number;
  xp: number;
};

export type SessionRow = {
  id: string;
  subject: Subject;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  question_count: number;
  correct_count: number;
};

export async function getChildren(parentId: string): Promise<ChildRow[]> {
  const { data } = await supabase
    .from("users")
    .select("id, name, email, paused, leaderboard_opt_out, hints_disabled")
    .eq("parent_id", parentId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as ChildRow[]).map((c) => ({
    ...c,
    name: c.name ?? "",
    email: c.email ?? "",
    paused: c.paused ?? false,
    leaderboard_opt_out: c.leaderboard_opt_out ?? false,
    hints_disabled: c.hints_disabled ?? false,
  }));
}

export async function getChildSubjectLevels(childId: string): Promise<SubjectLevelRow[]> {
  const { data } = await supabase
    .from("subject_levels")
    .select("subject, level, xp")
    .eq("user_id", childId);
  return (data ?? []) as SubjectLevelRow[];
}

export async function getChildRecentSessions(childId: string): Promise<SessionRow[]> {
  const { data } = await supabase.rpc("get_child_session_history", {
    p_child_id: childId,
    p_limit: 7,
    p_offset: 0,
  });
  return (data ?? []) as SessionRow[];
}

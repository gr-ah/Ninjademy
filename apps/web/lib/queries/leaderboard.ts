import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  LeaderboardEntry,
  MyLeaderboardRank,
  HallOfFameEntry,
  LeaderboardPeriod,
  Subject,
} from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type LeaderboardRow = { rank: number | string; user_id: string; display_name: string; xp: number | string };
type MyRankRow = { rank: number | string; xp: number | string };
type HallOfFameRow = { user_id: string; display_name: string; achieved_at: string; is_first: boolean };
type ClassLeaderboardStatusRow = { is_school_student: boolean; leaderboard_enabled: boolean };

type RpcResult<T> = { data: T | null; error: { message: string } | null };

export type MyClassLeaderboardStatus = { isSchoolStudent: boolean; leaderboardEnabled: boolean };

export async function getLeaderboard(
  supabase: DBClient,
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<LeaderboardEntry[]> {
  const { data, error } = (await supabase.rpc("get_leaderboard", {
    p_period: period,
    p_subject: subject,
  })) as RpcResult<LeaderboardRow[]>;
  if (error) {
    console.error("get_leaderboard failed:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    displayName: r.display_name,
    xp: Number(r.xp),
  }));
}

export async function getMyLeaderboardRank(
  supabase: DBClient,
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<MyLeaderboardRank> {
  const { data, error } = (await supabase
    .rpc("get_my_leaderboard_rank", { p_period: period, p_subject: subject })
    .maybeSingle()) as RpcResult<MyRankRow>;
  if (error || !data) return { rank: null, xp: 0 };
  return { rank: Number(data.rank), xp: Number(data.xp) };
}

export async function getMyClassLeaderboard(
  supabase: DBClient,
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<LeaderboardEntry[]> {
  const { data, error } = (await supabase.rpc("get_my_class_leaderboard", {
    p_period: period,
    p_subject: subject,
  })) as RpcResult<LeaderboardRow[]>;
  if (error) {
    console.error("get_my_class_leaderboard failed:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    displayName: r.display_name,
    xp: Number(r.xp),
  }));
}

export async function getMyClassLeaderboardRank(
  supabase: DBClient,
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<MyLeaderboardRank> {
  const { data, error } = (await supabase
    .rpc("get_my_class_leaderboard_rank", { p_period: period, p_subject: subject })
    .maybeSingle()) as RpcResult<MyRankRow>;
  if (error || !data) return { rank: null, xp: 0 };
  return { rank: Number(data.rank), xp: Number(data.xp) };
}

export async function getMyClassLeaderboardStatus(supabase: DBClient): Promise<MyClassLeaderboardStatus> {
  const { data, error } = (await supabase
    .rpc("get_my_class_leaderboard_status")
    .maybeSingle()) as RpcResult<ClassLeaderboardStatusRow>;
  if (error || !data) return { isSchoolStudent: false, leaderboardEnabled: false };
  return { isSchoolStudent: data.is_school_student, leaderboardEnabled: data.leaderboard_enabled };
}

export async function getHallOfFame(supabase: DBClient, subject: Subject): Promise<HallOfFameEntry[]> {
  const { data, error } = (await supabase.rpc("get_hall_of_fame", {
    p_subject: subject,
  })) as RpcResult<HallOfFameRow[]>;
  if (error) {
    console.error("get_hall_of_fame failed:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    userId: r.user_id,
    displayName: r.display_name,
    achievedAt: r.achieved_at,
    isFirst: r.is_first,
  }));
}

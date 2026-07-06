import { supabase } from "@/lib/supabase";
import type {
  LeaderboardEntry,
  MyLeaderboardRank,
  HallOfFameEntry,
  LeaderboardPeriod,
  Subject,
} from "@ninjademy/types";

type LeaderboardRow = { rank: number | string; user_id: string; display_name: string; xp: number | string };
type MyRankRow = { rank: number | string; xp: number | string };
type HallOfFameRow = { user_id: string; display_name: string; achieved_at: string; is_first: boolean };

export async function getLeaderboard(
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase.rpc("get_leaderboard", {
    p_period: period,
    p_subject: subject,
  });
  if (error) {
    console.error("get_leaderboard failed:", error.message);
    return [];
  }
  return ((data ?? []) as LeaderboardRow[]).map((r) => ({
    rank: Number(r.rank),
    userId: r.user_id,
    displayName: r.display_name,
    xp: Number(r.xp),
  }));
}

export async function getMyLeaderboardRank(
  period: LeaderboardPeriod,
  subject: Subject | null
): Promise<MyLeaderboardRank> {
  const { data, error } = await supabase
    .rpc("get_my_leaderboard_rank", { p_period: period, p_subject: subject })
    .maybeSingle();
  if (error || !data) return { rank: null, xp: 0 };
  const row = data as MyRankRow;
  return { rank: Number(row.rank), xp: Number(row.xp) };
}

export async function getHallOfFame(subject: Subject): Promise<HallOfFameEntry[]> {
  const { data, error } = await supabase.rpc("get_hall_of_fame", { p_subject: subject });
  if (error) {
    console.error("get_hall_of_fame failed:", error.message);
    return [];
  }
  return ((data ?? []) as HallOfFameRow[]).map((r) => ({
    userId: r.user_id,
    displayName: r.display_name,
    achievedAt: r.achieved_at,
    isFirst: r.is_first,
  }));
}

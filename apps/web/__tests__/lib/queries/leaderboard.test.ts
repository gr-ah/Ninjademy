import { describe, it, expect, vi } from "vitest";
import {
  getMyClassLeaderboard,
  getMyClassLeaderboardRank,
  getMyClassLeaderboardStatus,
} from "@/lib/queries/leaderboard";

function makeSupabase(rpcResults: Record<string, { data: unknown; error: { message: string } | null }>) {
  const rpc = vi.fn((fn: string) => {
    const result = rpcResults[fn] ?? { data: null, error: null };
    return {
      maybeSingle: () => Promise.resolve(result),
      then: (resolve: (v: typeof result) => unknown) => Promise.resolve(result).then(resolve),
    };
  });
  return { rpc } as unknown as Parameters<typeof getMyClassLeaderboard>[0];
}

describe("getMyClassLeaderboard", () => {
  it("maps rpc rows to LeaderboardEntry[]", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard: {
        data: [{ rank: "1", user_id: "u1", display_name: "Alex", xp: "42" }],
        error: null,
      },
    });
    const result = await getMyClassLeaderboard(supabase, "week", null);
    expect(result).toEqual([{ rank: 1, userId: "u1", displayName: "Alex", xp: 42 }]);
  });

  it("returns an empty array on error", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard: { data: null, error: { message: "boom" } },
    });
    const result = await getMyClassLeaderboard(supabase, "week", null);
    expect(result).toEqual([]);
  });
});

describe("getMyClassLeaderboardRank", () => {
  it("maps the rpc row to MyLeaderboardRank", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard_rank: { data: { rank: "3", xp: "10" }, error: null },
    });
    const result = await getMyClassLeaderboardRank(supabase, "week", null);
    expect(result).toEqual({ rank: 3, xp: 10 });
  });

  it("defaults to no rank when the rpc returns nothing", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard_rank: { data: null, error: null },
    });
    const result = await getMyClassLeaderboardRank(supabase, "week", null);
    expect(result).toEqual({ rank: null, xp: 0 });
  });
});

describe("getMyClassLeaderboardStatus", () => {
  it("maps a school student's row", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard_status: {
        data: { is_school_student: true, leaderboard_enabled: true },
        error: null,
      },
    });
    const result = await getMyClassLeaderboardStatus(supabase);
    expect(result).toEqual({ isSchoolStudent: true, leaderboardEnabled: true });
  });

  it("defaults to not-a-school-student when the rpc returns nothing", async () => {
    const supabase = makeSupabase({
      get_my_class_leaderboard_status: { data: null, error: null },
    });
    const result = await getMyClassLeaderboardStatus(supabase);
    expect(result).toEqual({ isSchoolStudent: false, leaderboardEnabled: false });
  });
});

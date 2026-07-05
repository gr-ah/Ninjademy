import { describe, it, expect, vi } from "vitest";
import { selectAdaptiveQuestions } from "@/lib/questions";
import type { Subject } from "@ninjademy/types";

function makeQuestion(level: number, idx: number) {
  return {
    id: `q-${level}-${idx}`,
    type: "multiple-choice" as const,
    prompt: `Question ${level}-${idx}`,
    options: ["A", "B"],
    level,
  };
}

// selectAdaptiveQuestions delegates row selection to the get_random_questions
// RPC (ORDER BY random() server-side) — these tests mock that RPC boundary
// and only assert on the resulting bucketing/slicing/band-proportion logic.
// The RPC's actual randomization is verified manually via Supabase Studio,
// not by this suite.
function mockSupabase(rows: ReturnType<typeof makeQuestion>[]) {
  return {
    rpc: vi.fn().mockResolvedValue({ data: rows, error: null }),
  } as unknown as Parameters<typeof selectAdaptiveQuestions>[0];
}

describe("selectAdaptiveQuestions", () => {
  const subject: Subject = "math";

  it("calls get_random_questions RPC with expected params", async () => {
    const supabase = mockSupabase(Array.from({ length: 20 }, (_, i) => makeQuestion(5, i)));
    await selectAdaptiveQuestions(supabase, subject, 5, 20);
    expect(supabase.rpc).toHaveBeenCalledWith(
      "get_random_questions",
      expect.objectContaining({ p_subject: subject, p_limit: 60 })
    );
  });

  it("returns empty array when no questions exist", async () => {
    const supabase = mockSupabase([]);
    const result = await selectAdaptiveQuestions(supabase, subject, 3, 20);
    expect(result).toEqual([]);
  });

  it("never exposes answer or explanation fields", async () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({
      ...makeQuestion(5, i),
      answer: "secret",
      explanation: "because",
    }));
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 5, 20);
    for (const q of result) {
      expect(q).not.toHaveProperty("answer");
      expect(q).not.toHaveProperty("explanation");
    }
  });

  it("level 1 player: only levels 1 and 2, no level 0", async () => {
    const rows = [
      ...Array.from({ length: 16 }, (_, i) => makeQuestion(1, i)),
      ...Array.from({ length: 4 }, (_, i) => makeQuestion(2, i)),
    ];
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 1, 20);
    expect(result.length).toBe(20);
    // All returned questions should come from levels 1 or 2
    const levels = result.map((q) => {
      const match = q.id.match(/^q-(\d+)/);
      return match ? parseInt(match[1]!) : -1;
    });
    for (const lvl of levels) {
      expect([1, 2]).toContain(lvl);
    }
  });

  it("max seeded level (9) with no level 10: no crash, returns available questions", async () => {
    const rows = [
      ...Array.from({ length: 20 }, (_, i) => makeQuestion(8, i)),
      ...Array.from({ length: 20 }, (_, i) => makeQuestion(9, i)),
    ];
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 9, 20);
    expect(result.length).toBe(20);
    expect(() => result).not.toThrow();
  });

  it("sparse level: backfills from current level", async () => {
    // Only 2 questions at level 4 (floor), 20 at level 5, 2 at level 6 (ceil)
    const rows = [
      ...Array.from({ length: 2 }, (_, i) => makeQuestion(4, i)),
      ...Array.from({ length: 20 }, (_, i) => makeQuestion(5, i)),
      ...Array.from({ length: 2 }, (_, i) => makeQuestion(6, i)),
    ];
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 5, 20);
    // Should still return 20 questions, backfilling from level 5
    expect(result.length).toBe(20);
  });

  it("returns at most count questions", async () => {
    const rows = Array.from({ length: 60 }, (_, i) => makeQuestion(5, i));
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 5, 20);
    expect(result.length).toBeLessThanOrEqual(20);
  });

  it("20/60/20 band: floor and ceil together never dominate over current-level questions", async () => {
    // Seed exactly 20% at floor (4), 60% at current (5), 20% at ceil (6)
    const rows = [
      ...Array.from({ length: 4 }, (_, i) => makeQuestion(4, i)),
      ...Array.from({ length: 12 }, (_, i) => makeQuestion(5, i)),
      ...Array.from({ length: 4 }, (_, i) => makeQuestion(6, i)),
    ];
    const supabase = mockSupabase(rows);
    const result = await selectAdaptiveQuestions(supabase, subject, 5, 20);
    const byLevel = result.reduce<Record<number, number>>((acc, q) => {
      const lvl = Number(q.id.match(/^q-(\d+)/)?.[1]);
      acc[lvl] = (acc[lvl] ?? 0) + 1;
      return acc;
    }, {});
    // Current level should be at least 50% of returned questions
    expect((byLevel[5] ?? 0) / result.length).toBeGreaterThanOrEqual(0.5);
  });
});

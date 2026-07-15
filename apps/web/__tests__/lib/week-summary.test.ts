import { describe, it, expect } from "vitest";
import { computeWeekSummary } from "@/lib/week-summary";

const DAY_MS = 24 * 60 * 60 * 1000;

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

function session(daysAgo: number, durationSeconds = 120) {
  return { startedAt: isoDaysAgo(daysAgo), durationSeconds };
}

describe("computeWeekSummary", () => {
  it("sums minutes and counts sessions from the last 7 days only", () => {
    const summary = computeWeekSummary([
      session(1, 120), // this week
      session(6, 180), // this week
      session(10, 300), // outside the 7-day window
    ]);
    expect(summary.minutes).toBe(5); // (120+180)/60
    expect(summary.sessionCount).toBe(2);
  });

  it("counts a streak of consecutive days ending today", () => {
    const summary = computeWeekSummary([session(0), session(1), session(2)]);
    expect(summary.dayStreak).toBe(3);
  });

  it("still counts yesterday's streak if today has no session yet", () => {
    const summary = computeWeekSummary([session(1), session(2), session(3)]);
    expect(summary.dayStreak).toBe(3);
  });

  it("resets to 0 once the last session is more than a day old with no play today", () => {
    const summary = computeWeekSummary([session(3), session(4)]);
    expect(summary.dayStreak).toBe(0);
  });

  it("returns zeros for no sessions", () => {
    const summary = computeWeekSummary([]);
    expect(summary).toEqual({ minutes: 0, sessionCount: 0, dayStreak: 0 });
  });
});

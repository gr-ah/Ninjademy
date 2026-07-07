import { describe, it, expect } from "vitest";
import { mergeActivityFeed } from "@/lib/activity-feed";
import type { SessionSummary, SubjectLevelReset } from "@ninjademy/types";

function makeSession(overrides: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: "s-1",
    subject: "math",
    startedAt: "2026-06-10T10:00:00Z",
    endedAt: "2026-06-10T10:10:00Z",
    durationSeconds: 90,
    questionCount: 10,
    correctCount: 8,
    accuracy: 0.8,
    ...overrides,
  };
}

function makeReset(overrides: Partial<SubjectLevelReset> = {}): SubjectLevelReset {
  return {
    id: "r-1",
    subject: "math",
    previousLevel: 20,
    targetLevel: 5,
    resetAt: "2026-06-10T10:00:00Z",
    ...overrides,
  };
}

describe("mergeActivityFeed", () => {
  it("returns an empty array when both inputs are empty", () => {
    expect(mergeActivityFeed([], [])).toEqual([]);
  });

  it("sorts sessions and resets together newest-first", () => {
    const oldSession = makeSession({ id: "s-old", startedAt: "2026-06-01T00:00:00Z" });
    const newReset = makeReset({ id: "r-new", resetAt: "2026-06-15T00:00:00Z" });
    const result = mergeActivityFeed([oldSession], [newReset]);
    expect(result.map((e) => (e.type === "session" ? e.data.id : e.data.id))).toEqual([
      "r-new",
      "s-old",
    ]);
  });

  it("tags each entry with its type and preserves the underlying data", () => {
    const session = makeSession();
    const reset = makeReset({ resetAt: "2026-06-20T00:00:00Z" });
    const result = mergeActivityFeed([session], [reset]);
    expect(result).toEqual([
      { type: "reset", timestamp: reset.resetAt, data: reset },
      { type: "session", timestamp: session.startedAt, data: session },
    ]);
  });
});

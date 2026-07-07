import type { SessionSummary, SubjectLevelReset } from "@ninjademy/types";

export type ActivityEntry =
  | { type: "session"; timestamp: string; data: SessionSummary }
  | { type: "reset"; timestamp: string; data: SubjectLevelReset };

// TODO(human): combine `sessions` and `resets` into a single feed for the
// parent dashboard's session history table, sorted newest-first.
export function mergeActivityFeed(
  sessions: SessionSummary[],
  resets: SubjectLevelReset[]
): ActivityEntry[] {
  const entries: ActivityEntry[] = [
    ...sessions.map((s): ActivityEntry => ({ type: "session", timestamp: s.startedAt, data: s })),
    ...resets.map((r): ActivityEntry => ({ type: "reset", timestamp: r.resetAt, data: r })),
  ];
  // Ties (same timestamp) put resets first — a reset is more likely to be
  // the action a parent is looking for right after it happens.
  return entries.sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (diff !== 0) return diff;
    return a.type === b.type ? 0 : a.type === "reset" ? -1 : 1;
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;

function dateKey(iso: string): string {
  return iso.slice(0, 10);
}

export interface WeekSummary {
  minutes: number;
  sessionCount: number;
  dayStreak: number;
}

// `sessions` should already be scoped to a bounded recent window (e.g. last
// 30 days) — day streak walks backward from today only as far as distinct
// session dates go, so a longer streak than the window covers is undercounted.
export function computeWeekSummary(
  sessions: { startedAt: string; durationSeconds: number }[]
): WeekSummary {
  const weekAgo = Date.now() - 7 * DAY_MS;
  const thisWeek = sessions.filter((s) => new Date(s.startedAt).getTime() >= weekAgo);
  const minutes = Math.round(thisWeek.reduce((sum, s) => sum + s.durationSeconds, 0) / 60);

  const days = new Set(sessions.map((s) => dateKey(s.startedAt)));
  let dayStreak = 0;
  const cursor = new Date();
  if (!days.has(dateKey(cursor.toISOString()))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (days.has(dateKey(cursor.toISOString()))) {
    dayStreak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return { minutes, sessionCount: thisWeek.length, dayStreak };
}

// Consecutive-correct streak rewards. Shared by the answer route (XP math)
// and the session UI (badge text) so the advertised multiplier always matches
// the XP actually awarded.
export const STREAK_TIER_1 = 5;
export const STREAK_TIER_2 = 10;

export function streakMultiplier(streak: number): number {
  if (streak >= STREAK_TIER_2) return 2;
  if (streak >= STREAK_TIER_1) return 1.5;
  return 1;
}

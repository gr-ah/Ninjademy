// Age gating from birth month + year. Mirrors apps/web/lib/age.ts (workspaces
// can't cross-import app code) and supabase/functions/request-child-consent
// (the authoritative server check). Conservative month-only turn-13 rule: a
// child is treated as 13 only the month after their birth month in the +13 year.

export const MINOR_AGE_THRESHOLD = 13;

export function computeAge(
  birthMonth: number,
  birthYear: number,
  now: Date = new Date()
): number {
  let age = now.getFullYear() - birthYear;
  if (now.getMonth() + 1 <= birthMonth) age--;
  return age;
}

export function isMinor(
  birthMonth: number,
  birthYear: number,
  now: Date = new Date()
): boolean {
  return computeAge(birthMonth, birthYear, now) < MINOR_AGE_THRESHOLD;
}

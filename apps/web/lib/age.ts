// Age gating from birth month + year only (data-minimizing — no exact DOB stored).
//
// Conservative turn-13 rule: with only month+year we can't know the exact day, so
// we treat someone as having turned 13 only AFTER their birth month passes in the
// +13 year. A child born Jun 2012 is still 12 through Jun 2025 and becomes 13 in
// Jul 2025. This keeps borderline kids in the protected (<13) class longer.

export const MINOR_AGE_THRESHOLD = 13;

export function computeAge(
  birthMonth: number,
  birthYear: number,
  now: Date = new Date()
): number {
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1; // getMonth() is 0-indexed
  let age = curYear - birthYear;
  if (curMonth <= birthMonth) age--;
  return age;
}

export function isMinor(
  birthMonth: number,
  birthYear: number,
  now: Date = new Date()
): boolean {
  return computeAge(birthMonth, birthYear, now) < MINOR_AGE_THRESHOLD;
}

// Validates raw birth inputs (e.g. from a form) before they're trusted. Returns
// null when invalid so callers can reject rather than compute a bogus age.
export function parseBirthInput(
  month: unknown,
  year: unknown,
  now: Date = new Date()
): { birthMonth: number; birthYear: number } | null {
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(m) || m < 1 || m > 12) return null;
  if (!Number.isInteger(y) || y < 1900 || y > now.getFullYear()) return null;
  return { birthMonth: m, birthYear: y };
}

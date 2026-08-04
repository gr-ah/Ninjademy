import type { UserProfile } from "./auth";

// A self-signup needs onboarding when we don't yet know their age. Children
// (parent_id set) are exempt — their birth is attested by the parent at creation.
// Existing parents/admins are exempt — they've already declared their role and
// shouldn't be pestered for a birthdate. School-managed students (rostered by
// a teacher/school admin) are exempt too — they never collect a birth date
// and already have role="student" set directly, so without this check they'd
// look identical to a genuine pre-onboarding self-signup.
export function needsOnboarding(profile: UserProfile | null): boolean {
  if (!profile) return false;
  if (profile.parent_id !== null) return false;
  if (profile.role !== "student") return false;
  if (profile.isSchoolManagedStudent) return false;
  return profile.birth_month === null || profile.birth_year === null;
}

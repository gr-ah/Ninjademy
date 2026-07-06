import type { EntitlementStatus, Subject } from "@ninjademy/types";

// Free through the first 2 levels of White Belt in every subject.
export const FREE_LEVEL_CAP: Record<Subject, number> = {
  math: 2,
  reading: 2,
  science: 2,
  writing: 2,
  coding: 2,
};

export interface EntitlementRow {
  entitlementStatus: EntitlementStatus;
  trialEndsAt: string | null;
  gracePeriodEndsAt: string | null;
  currentPeriodEndsAt: string | null;
}

export function freeLevelCap(subject: Subject): number {
  return FREE_LEVEL_CAP[subject];
}

// Does the user currently hold a paid-equivalent entitlement?
export function hasProAccess(entitlement: EntitlementRow, now = new Date()): boolean {
  switch (entitlement.entitlementStatus) {
    case "active":
      return true;
    case "trialing":
      return entitlement.trialEndsAt !== null && now < new Date(entitlement.trialEndsAt);
    case "past_due":
      return entitlement.gracePeriodEndsAt !== null && now < new Date(entitlement.gracePeriodEndsAt);
    case "canceled":
      return entitlement.currentPeriodEndsAt !== null && now < new Date(entitlement.currentPeriodEndsAt);
    default:
      return false; // "free"
  }
}

// The gate every level request passes through.
export function canAccessLevel(
  entitlement: EntitlementRow,
  subject: Subject,
  level: number,
  now = new Date()
): boolean {
  if (level <= freeLevelCap(subject)) return true;
  return hasProAccess(entitlement, now);
}

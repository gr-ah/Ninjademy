import type { EntitlementStatus, Subject } from "@ninjademy/types";
import { LEVELS_PER_BELT } from "@/lib/belts";

// Free through White Belt (levels 1–10) in every subject.
export const FREE_LEVEL_CAP: Record<Subject, number> = {
  math: LEVELS_PER_BELT,
  reading: LEVELS_PER_BELT,
  science: LEVELS_PER_BELT,
  writing: LEVELS_PER_BELT,
  coding: LEVELS_PER_BELT,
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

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

// Production kill-switch: Paddle production isn't configured yet, so billing
// (checkout UI + the level-cap gate) stays off until this is explicitly
// flipped on — set NEXT_PUBLIC_BILLING_ENABLED=true once Paddle production is
// ready. Defaults to disabled (fail closed to "free for everyone") so an
// unset var never leaves a real customer stuck behind a paywall with no way
// to pay. A function (not a module-load constant) so it reads live and tests
// can stub it per-case.
export function isBillingEnabled(): boolean {
  return process.env["NEXT_PUBLIC_BILLING_ENABLED"] === "true";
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
  if (!isBillingEnabled()) return true;
  if (level <= freeLevelCap(subject)) return true;
  return hasProAccess(entitlement, now);
}

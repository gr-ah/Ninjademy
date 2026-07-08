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

// True only in a real Vercel Production deployment (Preview/Development,
// including the dev branch's own Vercel environment, return false). Used to
// hard-block Paddle sandbox-only UI — the customer portal link and live
// pricing display — in Production regardless of what NEXT_PUBLIC_PADDLE_*
// vars happen to be set there, since Paddle production isn't wired up yet.
// VERCEL_ENV is injected automatically server-side; no dashboard opt-in
// needed (unlike its NEXT_PUBLIC_ client-exposed counterpart).
export function isProductionDeploy(): boolean {
  return process.env["VERCEL_ENV"] === "production";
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

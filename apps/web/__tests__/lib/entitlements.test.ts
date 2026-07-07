import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { hasProAccess, canAccessLevel, freeLevelCap, isBillingEnabled, type EntitlementRow } from "@/lib/entitlements";

function entitlement(overrides: Partial<EntitlementRow> = {}): EntitlementRow {
  return {
    entitlementStatus: "free",
    trialEndsAt: null,
    gracePeriodEndsAt: null,
    currentPeriodEndsAt: null,
    ...overrides,
  };
}

const NOW = new Date("2026-07-06T00:00:00Z");
const PAST = new Date("2026-07-01T00:00:00Z").toISOString();
const FUTURE = new Date("2026-07-10T00:00:00Z").toISOString();

describe("hasProAccess", () => {
  it("free — always false", () => {
    expect(hasProAccess(entitlement({ entitlementStatus: "free" }), NOW)).toBe(false);
  });

  it("active — always true", () => {
    expect(hasProAccess(entitlement({ entitlementStatus: "active" }), NOW)).toBe(true);
  });

  it("trialing — true before trialEndsAt, false after or when null", () => {
    expect(hasProAccess(entitlement({ entitlementStatus: "trialing", trialEndsAt: FUTURE }), NOW)).toBe(true);
    expect(hasProAccess(entitlement({ entitlementStatus: "trialing", trialEndsAt: PAST }), NOW)).toBe(false);
    expect(hasProAccess(entitlement({ entitlementStatus: "trialing", trialEndsAt: null }), NOW)).toBe(false);
  });

  it("past_due — true before gracePeriodEndsAt, false after or when null", () => {
    expect(hasProAccess(entitlement({ entitlementStatus: "past_due", gracePeriodEndsAt: FUTURE }), NOW)).toBe(true);
    expect(hasProAccess(entitlement({ entitlementStatus: "past_due", gracePeriodEndsAt: PAST }), NOW)).toBe(false);
    expect(hasProAccess(entitlement({ entitlementStatus: "past_due", gracePeriodEndsAt: null }), NOW)).toBe(false);
  });

  it("canceled — true before currentPeriodEndsAt, false after or when null", () => {
    expect(hasProAccess(entitlement({ entitlementStatus: "canceled", currentPeriodEndsAt: FUTURE }), NOW)).toBe(true);
    expect(hasProAccess(entitlement({ entitlementStatus: "canceled", currentPeriodEndsAt: PAST }), NOW)).toBe(false);
    expect(hasProAccess(entitlement({ entitlementStatus: "canceled", currentPeriodEndsAt: null }), NOW)).toBe(false);
  });
});

describe("freeLevelCap", () => {
  it("is 2 (first 2 White Belt levels) for every subject", () => {
    for (const subject of ["math", "reading", "science", "writing", "coding"] as const) {
      expect(freeLevelCap(subject)).toBe(2);
    }
  });
});

describe("isBillingEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to disabled when unset", () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "");
    expect(isBillingEnabled()).toBe(false);
  });

  it("is enabled only when exactly \"true\"", () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
    expect(isBillingEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "false");
    expect(isBillingEnabled()).toBe(false);
  });
});

describe("canAccessLevel", () => {
  const free = entitlement({ entitlementStatus: "free" });
  const active = entitlement({ entitlementStatus: "active" });

  describe("with billing enabled", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("allows any status at or below the free cap", () => {
      expect(canAccessLevel(free, "math", 1, NOW)).toBe(true);
      expect(canAccessLevel(free, "math", 2, NOW)).toBe(true);
    });

    it("denies a free user above the cap", () => {
      expect(canAccessLevel(free, "math", 3, NOW)).toBe(false);
    });

    it("allows an active user above the cap", () => {
      expect(canAccessLevel(active, "math", 3, NOW)).toBe(true);
      expect(canAccessLevel(active, "math", 100, NOW)).toBe(true);
    });
  });

  describe("with billing disabled (Production kill-switch, default)", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("allows a free user past the cap regardless of entitlement", () => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "");
      expect(canAccessLevel(free, "math", 3, NOW)).toBe(true);
      expect(canAccessLevel(free, "math", 100, NOW)).toBe(true);
    });
  });
});

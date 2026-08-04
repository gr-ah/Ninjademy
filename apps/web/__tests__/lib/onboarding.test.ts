import { describe, it, expect } from "vitest";
import { needsOnboarding } from "@/lib/onboarding";
import type { UserProfile } from "@/lib/auth";

const base: UserProfile = {
  id: "u1",
  email: "a@b.com",
  name: "A",
  role: "student",
  paused: false,
  parent_id: null,
  theme: "dark",
  birth_month: null,
  birth_year: null,
  username: null,
  daily_reminder_opt_in: true,
  weekly_report_opt_in: true,
  created_at: "2025-01-01",
  paddle_customer_id: null,
  completed_tours: [],
  schoolDisabled: false,
  schoolPendingApproval: false,
  isSchoolManagedStudent: false,
};

describe("needsOnboarding", () => {
  it("is false for a null profile", () => {
    expect(needsOnboarding(null)).toBe(false);
  });

  it("is true for a self-signup student with no birth data", () => {
    expect(needsOnboarding(base)).toBe(true);
  });

  it("is false once birth month + year are set", () => {
    expect(needsOnboarding({ ...base, birth_month: 6, birth_year: 2000 })).toBe(false);
  });

  it("is true if only one of month/year is set", () => {
    expect(needsOnboarding({ ...base, birth_month: 6 })).toBe(true);
    expect(needsOnboarding({ ...base, birth_year: 2000 })).toBe(true);
  });

  it("exempts children (parent_id set)", () => {
    expect(needsOnboarding({ ...base, parent_id: "parent-1" })).toBe(false);
  });

  it("exempts existing parents and admins", () => {
    expect(needsOnboarding({ ...base, role: "parent" })).toBe(false);
    expect(needsOnboarding({ ...base, role: "admin" })).toBe(false);
  });

  it("exempts school-managed students even with no birth data set", () => {
    expect(needsOnboarding({ ...base, isSchoolManagedStudent: true })).toBe(false);
  });
});

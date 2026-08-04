import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/queries/schools", () => ({
  getStaffSchool: vi.fn(),
  isStudentSchoolDisabled: vi.fn(),
  isStudentSchoolPendingApproval: vi.fn(),
  hasClassMembership: vi.fn(),
}));

import { createClient } from "@/lib/supabase";
import {
  getStaffSchool,
  isStudentSchoolDisabled,
  isStudentSchoolPendingApproval,
  hasClassMembership,
} from "@/lib/queries/schools";
import { getUser, getProfile } from "@/lib/auth";

function makeProfileSupabase(role: string) {
  return {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () =>
            Promise.resolve({
              data: {
                id: "u1",
                email: "u1@x.com",
                name: "User",
                role,
                paused: false,
                parent_id: null,
                theme: "dark",
                birth_month: null,
                birth_year: null,
                username: null,
                daily_reminder_opt_in: true,
                weekly_report_opt_in: true,
                created_at: "2026-01-01T00:00:00Z",
                paddle_customer_id: null,
              },
              error: null,
            }),
        }),
      }),
    }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

describe("getUser", () => {
  it("returns the user on a normal call", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    expect(await getUser()).toEqual({ id: "u1" });
  });

  // A stale/already-rotated refresh token after a long-idle tab makes
  // supabase.auth.getUser() throw instead of returning {error} — the same
  // failure mode middleware.ts already guards against. Regression test for
  // the crash reported on sign-out after a long idle session.
  it("returns null instead of throwing when the auth call fails", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockRejectedValue(new Error("Invalid Refresh Token: Already Used")) },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    await expect(getUser()).resolves.toBeNull();
  });
});

describe("getProfile schoolDisabled resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips the extra query and is false for a parent", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("parent"));
    const profile = await getProfile();
    expect(profile?.schoolDisabled).toBe(false);
    expect(getStaffSchool).not.toHaveBeenCalled();
    expect(isStudentSchoolDisabled).not.toHaveBeenCalled();
  });

  it("is true for an educator whose school is disabled", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("educator"));
    vi.mocked(getStaffSchool).mockResolvedValue({
      id: "school-1",
      name: "Lincoln Elementary",
      logoUrl: null,
      accentColor: null,
      address: null,
      country: null,
      createdBy: null,
      createdAt: "2026-01-01T00:00:00Z",
      disabledAt: "2026-02-01T00:00:00Z",
      approvedAt: "2026-01-01T00:00:00Z",
    });
    const profile = await getProfile();
    expect(profile?.schoolDisabled).toBe(true);
  });

  it("is false for an educator with no school yet", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("educator"));
    vi.mocked(getStaffSchool).mockResolvedValue(null);
    const profile = await getProfile();
    expect(profile?.schoolDisabled).toBe(false);
  });

  it("is true for a student rostered in a disabled school", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("student"));
    vi.mocked(isStudentSchoolDisabled).mockResolvedValue(true);
    const profile = await getProfile();
    expect(profile?.schoolDisabled).toBe(true);
  });

  it("is false for an admin", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("admin"));
    const profile = await getProfile();
    expect(profile?.schoolDisabled).toBe(false);
    expect(getStaffSchool).not.toHaveBeenCalled();
    expect(isStudentSchoolDisabled).not.toHaveBeenCalled();
  });
});

describe("getProfile schoolPendingApproval resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is true for a student rostered in a not-yet-approved school", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("student"));
    vi.mocked(isStudentSchoolPendingApproval).mockResolvedValue(true);
    const profile = await getProfile();
    expect(profile?.schoolPendingApproval).toBe(true);
  });

  it("is false for a student rostered in an approved school", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("student"));
    vi.mocked(isStudentSchoolPendingApproval).mockResolvedValue(false);
    const profile = await getProfile();
    expect(profile?.schoolPendingApproval).toBe(false);
  });

  // Staff must keep full access (create classes, invite co-staff) while
  // their school is pending — unlike schoolDisabled, this check is
  // deliberately student-only.
  it("is false for an educator regardless of their school's approval state, and never queries it", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("educator"));
    vi.mocked(getStaffSchool).mockResolvedValue({
      id: "school-1",
      name: "Lincoln Elementary",
      logoUrl: null,
      accentColor: null,
      address: null,
      country: null,
      createdBy: null,
      createdAt: "2026-01-01T00:00:00Z",
      disabledAt: null,
      approvedAt: null,
    });
    const profile = await getProfile();
    expect(profile?.schoolPendingApproval).toBe(false);
    expect(isStudentSchoolPendingApproval).not.toHaveBeenCalled();
  });

  it("is false for a parent and an admin", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("parent"));
    const parentProfile = await getProfile();
    expect(parentProfile?.schoolPendingApproval).toBe(false);

    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("admin"));
    const adminProfile = await getProfile();
    expect(adminProfile?.schoolPendingApproval).toBe(false);
    expect(isStudentSchoolPendingApproval).not.toHaveBeenCalled();
  });
});

describe("getProfile isSchoolManagedStudent resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is true for a student rostered to any class", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("student"));
    vi.mocked(hasClassMembership).mockResolvedValue(true);
    const profile = await getProfile();
    expect(profile?.isSchoolManagedStudent).toBe(true);
  });

  it("is false for a self-signup student with no class_students row", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("student"));
    vi.mocked(hasClassMembership).mockResolvedValue(false);
    const profile = await getProfile();
    expect(profile?.isSchoolManagedStudent).toBe(false);
  });

  it("skips the query entirely for non-student roles", async () => {
    vi.mocked(createClient).mockResolvedValue(makeProfileSupabase("parent"));
    const profile = await getProfile();
    expect(profile?.isSchoolManagedStudent).toBe(false);
    expect(hasClassMembership).not.toHaveBeenCalled();
  });
});

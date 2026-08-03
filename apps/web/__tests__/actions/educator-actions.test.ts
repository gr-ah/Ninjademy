import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getProfile: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/mfa", () => ({ needsMfaStepUp: vi.fn().mockResolvedValue(false) }));
vi.mock("@/lib/queries/schools", () => ({
  verifyStudentAccess: vi.fn(),
  verifyClassOwnership: vi.fn(),
  getStaffSchool: vi.fn(),
  getStaffRole: vi.fn(),
}));
vi.mock("@/lib/queries/subject-levels", () => ({
  resetSubjectLevel: vi.fn(),
  upsertSubjectLevel: vi.fn(),
}));

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getProfile } from "@/lib/auth";
import { needsMfaStepUp } from "@/lib/mfa";
import { verifyStudentAccess, verifyClassOwnership, getStaffSchool, getStaffRole } from "@/lib/queries/schools";
import { upsertSubjectLevel } from "@/lib/queries/subject-levels";
import {
  createSchoolAndUpgrade,
  createStudentAccount,
  bulkCreateStudents,
  pauseStudent,
  removeStaffMember,
  uploadSchoolLogo,
  deleteStudentAccount,
  removeStudentFromClass,
  createClass,
  updateClass,
  updateSchoolBranding,
  acceptStaffInvite,
} from "@/app/(app)/educator/actions";

// A chainable mock that resolves to `result` when awaited or when a
// terminal method (.single()/.limit()) is called — mirrors
// __tests__/actions/parent-actions.test.ts's convention.
function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    update: () => self,
    insert: () => self,
    delete: () => self,
    eq: () => self,
    is: () => self,
    order: () => self,
    limit: () => Promise.resolve(result),
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result).then(res, rej),
  };
  return self;
}

const educatorProfile = { id: "educator-1", role: "educator", email: "teacher@example.com" };

function makeRegularClient(tableResults: Record<string, unknown> = {}) {
  return {
    from: vi.fn((table: string) => chain(tableResults[table] ?? { data: null, error: null })),
  };
}

function makeAdminClient({
  createUser = { data: { user: { id: "new-student-1" } as { id: string } | null }, error: null as unknown },
  deleteUser = { error: null as unknown },
  usersUpdate = { data: [{ id: "new-student-1" }], error: null as unknown },
  classStudentsInsert = { error: null as unknown },
  schoolsInsert = { data: { id: "school-1" }, error: null as unknown },
  schoolStaffInsert = { error: null as unknown },
  schoolStaffSelect = { data: null as unknown, error: null as unknown },
}: Record<string, unknown> = {}) {
  return {
    auth: {
      admin: {
        createUser: vi.fn().mockResolvedValue(createUser),
        deleteUser: vi.fn().mockResolvedValue(deleteUser),
        updateUserById: vi.fn().mockResolvedValue({ error: null }),
      },
    },
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
    from: vi.fn((table: string) => {
      // Same mock shape serves both createStudentAccountCore's
      // .update(...).select("id") (needs `data`) and createSchoolAndUpgrade's
      // plain role-flip .update(...) (only checks `error`) — one result
      // satisfies both since neither test in this file needs them to differ.
      if (table === "users") return chain(usersUpdate);
      if (table === "class_students") return chain(classStudentsInsert);
      if (table === "schools") return chain(schoolsInsert);
      if (table === "school_staff") return { ...chain(schoolStaffInsert), select: () => chain(schoolStaffSelect) };
      return chain({ data: null, error: null });
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getProfile).mockResolvedValue(educatorProfile as never);
  vi.mocked(createClient).mockResolvedValue(makeRegularClient() as never);
  vi.mocked(createAdminClient).mockReturnValue(makeAdminClient() as never);
  vi.mocked(needsMfaStepUp).mockResolvedValue(false);
  vi.mocked(getStaffSchool).mockResolvedValue(null);
  vi.mocked(getStaffRole).mockResolvedValue(null);
  vi.mocked(verifyClassOwnership).mockResolvedValue(true);
  vi.mocked(verifyStudentAccess).mockResolvedValue(true);
  vi.mocked(upsertSubjectLevel).mockResolvedValue({ error: null });
});

// ── createSchoolAndUpgrade ───────────────────────────────────────────────────

describe("createSchoolAndUpgrade", () => {
  it("rejects admin accounts", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, role: "admin" } as never);
    const result = await createSchoolAndUpgrade("Lincoln Elementary");
    expect(result.error).toBe("Not available for admin accounts");
  });

  it("blocks a second school when the caller already has one — checks actual", async () => {
    // Actual membership, not just role === "educator" (an orphaned educator
    // with role=educator but no school_staff row must be able to create a
    // new one — see the comment in the action itself).
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "existing-school" } as never);
    const result = await createSchoolAndUpgrade("New School");
    expect(result.error).toBe("You already manage a school");
  });

  it("creates the school, the owner staff row, and flips role to educator", async () => {
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    vi.mocked(getProfile).mockResolvedValue({ id: "student-1", role: "student", email: "s@x.com" } as never);
    const result = await createSchoolAndUpgrade("Lincoln Elementary");
    expect(result.error).toBeNull();
    expect(adminMock.from).toHaveBeenCalledWith("schools");
    expect(adminMock.from).toHaveBeenCalledWith("school_staff");
    expect(adminMock.from).toHaveBeenCalledWith("users");
  });

  it("notifies admin of the new signup via the notify-school-signup function", async () => {
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    vi.mocked(getProfile).mockResolvedValue({ id: "student-1", role: "student", email: "s@x.com" } as never);
    await createSchoolAndUpgrade("Lincoln Elementary");
    expect(adminMock.functions.invoke).toHaveBeenCalledWith("notify-school-signup", {
      body: { schoolName: "Lincoln Elementary", creatorEmail: "s@x.com" },
    });
  });

  it("does not fail school creation when the notify email invoke resolves with an error", async () => {
    // Matches the existing send-school-invite-email call's contract: invoke()
    // resolves {data, error} rather than throwing on a function-level
    // failure (a 5xx from the Edge Function), same "best-effort" posture —
    // no try/catch needed for that case.
    const adminMock = makeAdminClient();
    adminMock.functions.invoke = vi.fn().mockResolvedValue({ data: null, error: { message: "send_failed" } });
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    vi.mocked(getProfile).mockResolvedValue({ id: "student-1", role: "student", email: "s@x.com" } as never);
    const result = await createSchoolAndUpgrade("Lincoln Elementary");
    expect(result.error).toBeNull();
  });

  it("rolls back the school insert when the school_staff insert fails", async () => {
    const deleteSchoolChain = vi.fn();
    const adminMock = makeAdminClient({ schoolStaffInsert: { error: { message: "insert failed" } } });
    // Track the .delete() call on the schools table for the rollback assertion.
    const originalFrom = adminMock.from;
    adminMock.from = vi.fn((table: string) => {
      if (table === "schools") {
        const c = chain({ data: { id: "school-1" }, error: null });
        c["delete"] = () => {
          deleteSchoolChain();
          return c;
        };
        return c;
      }
      return originalFrom(table);
    });
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await createSchoolAndUpgrade("Lincoln Elementary");
    expect(result.error).toBe("Failed to create school");
    expect(deleteSchoolChain).toHaveBeenCalled();
  });
});

// ── createClass ──────────────────────────────────────────────────────────────

describe("createClass", () => {
  beforeEach(() => {
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "school-1" } as never);
  });

  it("requires an existing school", async () => {
    vi.mocked(getStaffSchool).mockResolvedValue(null);
    const result = await createClass("Room 4");
    expect(result.error).toBe("Create a school first");
  });

  it("rejects a floor longer than 50 characters", async () => {
    const result = await createClass("Room 4", "F".repeat(51), null);
    expect(result.error).toBe("Floor must be 50 characters or fewer");
  });

  it("rejects a building longer than 100 characters", async () => {
    const result = await createClass("Room 4", null, "B".repeat(101));
    expect(result.error).toBe("Building must be 100 characters or fewer");
  });

  it("rejects a grade longer than 30 characters", async () => {
    const result = await createClass("Room 4", null, null, "G".repeat(31));
    expect(result.error).toBe("Grade must be 30 characters or fewer");
  });

  it("rejects a division longer than 50 characters", async () => {
    const result = await createClass("Room 4", null, null, null, "D".repeat(51));
    expect(result.error).toBe("Division must be 50 characters or fewer");
  });

  it("treats blank floor/building/grade/division as null rather than empty-string", async () => {
    let inserted: Record<string, unknown> | undefined;
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => {
        const c = chain({ data: { id: "class-1" }, error: null });
        c["insert"] = (row: Record<string, unknown>) => {
          inserted = row;
          return c;
        };
        return c;
      }),
    } as never);

    const result = await createClass("Room 4", "  ", "", "", "  ");
    expect(result.error).toBeNull();
    expect(inserted).toMatchObject({ name: "Room 4", floor: null, building: null, grade: null, division: null });
  });

  it("passes trimmed floor, building, grade, and division through to the insert", async () => {
    let inserted: Record<string, unknown> | undefined;
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => {
        const c = chain({ data: { id: "class-1" }, error: null });
        c["insert"] = (row: Record<string, unknown>) => {
          inserted = row;
          return c;
        };
        return c;
      }),
    } as never);

    const result = await createClass("Room 4", " 2nd floor ", " Main building ", " 5th Grade ", " Section A ");
    expect(result.error).toBeNull();
    expect(inserted).toMatchObject({
      name: "Room 4",
      floor: "2nd floor",
      building: "Main building",
      grade: "5th Grade",
      division: "Section A",
    });
  });
});

describe("updateClass", () => {
  it("rejects a caller who doesn't own the class", async () => {
    vi.mocked(verifyClassOwnership).mockResolvedValue(false);
    const result = await updateClass("class-1", "Room 4");
    expect(result.error).toBe("Not your class");
  });

  it("rejects a floor longer than 50 characters", async () => {
    const result = await updateClass("class-1", "Room 4", "F".repeat(51), null);
    expect(result.error).toBe("Floor must be 50 characters or fewer");
  });

  it("rejects a building longer than 100 characters", async () => {
    const result = await updateClass("class-1", "Room 4", null, "B".repeat(101));
    expect(result.error).toBe("Building must be 100 characters or fewer");
  });

  it("rejects a grade longer than 30 characters", async () => {
    const result = await updateClass("class-1", "Room 4", null, null, "G".repeat(31));
    expect(result.error).toBe("Grade must be 30 characters or fewer");
  });

  it("rejects a division longer than 50 characters", async () => {
    const result = await updateClass("class-1", "Room 4", null, null, null, "D".repeat(51));
    expect(result.error).toBe("Division must be 50 characters or fewer");
  });

  it("treats blank floor/building/grade/division as null rather than empty-string", async () => {
    let updated: Record<string, unknown> | undefined;
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => {
        const c = chain({ data: null, error: null });
        c["update"] = (row: Record<string, unknown>) => {
          updated = row;
          return c;
        };
        return c;
      }),
    } as never);

    const result = await updateClass("class-1", "Room 4", "  ", "", "", "  ");
    expect(result.error).toBeNull();
    expect(updated).toMatchObject({ name: "Room 4", floor: null, building: null, grade: null, division: null });
  });

  it("passes trimmed name, floor, building, grade, and division through to the update", async () => {
    let updated: Record<string, unknown> | undefined;
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => {
        const c = chain({ data: null, error: null });
        c["update"] = (row: Record<string, unknown>) => {
          updated = row;
          return c;
        };
        return c;
      }),
    } as never);

    const result = await updateClass(
      "class-1",
      " Room 4 ",
      " 2nd floor ",
      " Main building ",
      " 5th Grade ",
      " Section A "
    );
    expect(result.error).toBeNull();
    expect(updated).toMatchObject({
      name: "Room 4",
      floor: "2nd floor",
      building: "Main building",
      grade: "5th Grade",
      division: "Section A",
    });
  });
});

// ── updateSchoolBranding ─────────────────────────────────────────────────────

describe("updateSchoolBranding", () => {
  beforeEach(() => {
    vi.mocked(getStaffRole).mockResolvedValue("owner" as never);
  });

  it("blocks a non-owner", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("teacher" as never);
    const result = await updateSchoolBranding("school-1", "Lincoln Elementary", null, null, null);
    expect(result.error).toBe("Only the School Admin can update branding");
  });

  it("rejects an address longer than 300 characters", async () => {
    const result = await updateSchoolBranding("school-1", "Lincoln Elementary", null, "A".repeat(301), null);
    expect(result.error).toBe("Address must be 300 characters or fewer");
  });

  it("rejects a country longer than 100 characters", async () => {
    const result = await updateSchoolBranding("school-1", "Lincoln Elementary", null, null, "C".repeat(101));
    expect(result.error).toBe("Country must be 100 characters or fewer");
  });

  it("passes trimmed address and country through to the update", async () => {
    let updated: Record<string, unknown> | undefined;
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => {
        const c = chain({ data: null, error: null });
        c["update"] = (row: Record<string, unknown>) => {
          updated = row;
          return c;
        };
        return c;
      }),
    } as never);

    const result = await updateSchoolBranding(
      "school-1",
      "Lincoln Elementary",
      "#4ade80",
      " 123 Main St ",
      " United States "
    );
    expect(result.error).toBeNull();
    expect(updated).toMatchObject({ address: "123 Main St", country: "United States" });
  });
});

// ── createStudentAccount ─────────────────────────────────────────────────────

describe("createStudentAccount", () => {
  it("returns error when profile is not an educator", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, role: "parent" } as never);
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(result.error).toBe("Not an educator account");
  });

  it("returns error when the caller doesn't own the class", async () => {
    vi.mocked(verifyClassOwnership).mockResolvedValue(false);
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(result.error).toBe("Not your class");
  });

  it("returns error when the caller's school has been disabled", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, schoolDisabled: true } as never);
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(result.error).toMatch(/disabled/i);
    expect(verifyClassOwnership).not.toHaveBeenCalled();
  });

  it("returns error when auth user creation fails", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdminClient({ createUser: { data: { user: null }, error: { message: "email taken" } } }) as never
    );
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(result.error).toBe("email taken");
  });

  it("rolls back the auth user when the class_students insert fails", async () => {
    const deleteUserMock = vi.fn().mockResolvedValue({ error: null });
    const adminMock = makeAdminClient({ classStudentsInsert: { error: { message: "roster insert failed" } } });
    adminMock.auth.admin.deleteUser = deleteUserMock;
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(deleteUserMock).toHaveBeenCalledWith("new-student-1");
    expect(result.error).toBe("Failed to add the student to the class");
  });

  it("returns generated username and temporary password on success", async () => {
    const result = await createStudentAccount("class-1", "Ava Chen");
    expect(result.error).toBeNull();
    expect(result.studentId).toBe("new-student-1");
    expect(result.username).toBe("ava_chen");
    expect(result.temporaryPassword).toBeTruthy();
  });

  it("seeds a starting belt for each non-White-Belt subject and skips level-1 entries", async () => {
    await createStudentAccount("class-1", "Ava Chen", undefined, { math: 11, reading: 1, science: 31 });
    expect(upsertSubjectLevel).toHaveBeenCalledWith("new-student-1", "math", 11, 0);
    expect(upsertSubjectLevel).toHaveBeenCalledWith("new-student-1", "science", 31, 0);
    expect(upsertSubjectLevel).not.toHaveBeenCalledWith("new-student-1", "reading", 1, 0);
  });

  it("does not fail account creation when a belt-seed write errors", async () => {
    vi.mocked(upsertSubjectLevel).mockResolvedValue({ error: { message: "boom" } as never });
    const result = await createStudentAccount("class-1", "Ava Chen", undefined, { math: 11 });
    expect(result.error).toBeNull();
    expect(result.studentId).toBe("new-student-1");
  });
});

// ── bulkCreateStudents ────────────────────────────────────────────────────────

describe("bulkCreateStudents", () => {
  it("never throws and returns one error row per input row when unauthorized", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    const rows = [{ name: "Ava" }, { name: "Liam" }];
    const results = await bulkCreateStudents("class-1", rows);
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.status === "error")).toBe(true);
  });

  it("returns one error row per input row when the class isn't owned", async () => {
    vi.mocked(verifyClassOwnership).mockResolvedValue(false);
    const rows = [{ name: "Ava" }, { name: "Liam" }, { name: "Noah" }];
    const results = await bulkCreateStudents("class-1", rows);
    expect(results).toHaveLength(3);
    expect(results.every((r) => r.status === "error" && r.error === "Not your class")).toBe(true);
  });

  it("returns one error row per input row when the caller's school has been disabled", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, schoolDisabled: true } as never);
    const rows = [{ name: "Ava" }, { name: "Liam" }];
    const results = await bulkCreateStudents("class-1", rows);
    expect(results).toHaveLength(2);
    expect(results.every((r) => r.status === "error" && /disabled/i.test(r.error ?? ""))).toBe(true);
    expect(verifyClassOwnership).not.toHaveBeenCalled();
  });

  it("threads per-row startingLevels to that row's account creation", async () => {
    const rows = [{ name: "Ava", startingLevels: { math: 11 } }, { name: "Liam" }];
    const results = await bulkCreateStudents("class-1", rows);
    expect(results.every((r) => r.status === "success")).toBe(true);
    expect(upsertSubjectLevel).toHaveBeenCalledTimes(1);
    expect(upsertSubjectLevel).toHaveBeenCalledWith("new-student-1", "math", 11, 0);
  });

  it("is partial-failure tolerant: one bad row doesn't abort the batch, result length always matches input length", async () => {
    // Row 2 supplies a recoveryEmail that's already taken — this is the one
    // failure mode createStudentAccountCore deliberately does NOT retry
    // (retrying with a new username wouldn't change a fixed email), so it's
    // a clean single-attempt failure rather than one that gets silently
    // retried away like a synthetic-email username collision would.
    const adminMock = makeAdminClient();
    adminMock.auth.admin.createUser = vi.fn().mockImplementation(({ email }: { email: string }) => {
      if (email === "taken@example.com") {
        return Promise.resolve({ data: { user: null }, error: { message: "row 2 failed" } });
      }
      return Promise.resolve({ data: { user: { id: `student-${email}` } }, error: null });
    });
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);

    const rows = [{ name: "Ava" }, { name: "Liam", recoveryEmail: "taken@example.com" }, { name: "Noah" }];
    const results = await bulkCreateStudents("class-1", rows);

    expect(results).toHaveLength(3);
    expect(results[0]!.status).toBe("success");
    expect(results[1]!.status).toBe("error");
    expect(results[1]!.error).toBe("row 2 failed");
    expect(results[2]!.status).toBe("success");
  });
});

// ── pauseStudent ──────────────────────────────────────────────────────────────

describe("pauseStudent", () => {
  it("does nothing when ownership check fails", async () => {
    vi.mocked(verifyStudentAccess).mockResolvedValue(false);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    await pauseStudent("student-1", true);
    expect(adminMock.from).not.toHaveBeenCalledWith("users");
  });

  it("updates the student's paused flag via the admin client when owned", async () => {
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    await pauseStudent("student-1", true);
    expect(adminMock.from).toHaveBeenCalledWith("users");
  });

  it("does nothing when the caller's school has been disabled", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, schoolDisabled: true } as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    await pauseStudent("student-1", true);
    expect(verifyStudentAccess).not.toHaveBeenCalled();
    expect(adminMock.from).not.toHaveBeenCalledWith("users");
  });
});

// ── acceptStaffInvite ─────────────────────────────────────────────────────────
// Unlike every other action here, this one must NOT check the caller's own
// profile.schoolDisabled — a first-time invitee usually has no school of
// their own yet, so that would always resolve false. It has to check the
// invite's *target* school instead.

describe("acceptStaffInvite", () => {
  const validInvite = {
    id: "invite-1",
    school_id: "school-1",
    email: "teacher@example.com",
    staff_role: "member",
    status: "pending",
    expires_at: "2099-01-01T00:00:00Z",
    invited_by: "owner-1",
  };

  function makeInviteAdminClient({
    invite = validInvite,
    school = { disabled_at: null as string | null },
  }: { invite?: unknown; school?: { disabled_at: string | null } } = {}) {
    return {
      from: vi.fn((table: string) => {
        if (table === "pending_school_staff_invite") return chain({ data: invite, error: null });
        if (table === "schools") return chain({ data: school, error: null });
        if (table === "school_staff") return chain({ data: null, error: null }); // no existing membership
        if (table === "users") return chain({ error: null });
        return chain({ data: null, error: null });
      }),
    };
  }

  beforeEach(() => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, role: "student" } as never);
  });

  it("rejects joining a disabled school even though the invitee's own profile.schoolDisabled is false", async () => {
    const adminMock = makeInviteAdminClient({ school: { disabled_at: "2026-01-01T00:00:00Z" } });
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await acceptStaffInvite("token-1");
    expect(result.error).toMatch(/disabled/i);
    expect(adminMock.from).not.toHaveBeenCalledWith("school_staff");
  });

  it("succeeds when the target school is not disabled", async () => {
    const adminMock = makeInviteAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await acceptStaffInvite("token-1");
    expect(result.error).toBeNull();
  });
});

// ── removeStaffMember ─────────────────────────────────────────────────────────

describe("removeStaffMember", () => {
  it("returns error when profile is not an educator", async () => {
    vi.mocked(getProfile).mockResolvedValue({ ...educatorProfile, role: "parent" } as never);
    const result = await removeStaffMember("target-1");
    expect(result.error).toBe("Unauthorized");
  });

  it("blocks removal when MFA is enrolled but the session hasn't stepped up", async () => {
    vi.mocked(needsMfaStepUp).mockResolvedValue(true);
    const result = await removeStaffMember("target-1");
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
  });

  it("rejects when the caller isn't the school owner", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("teacher");
    const result = await removeStaffMember("target-1");
    expect(result.error).toBe("Only the School Admin can remove staff");
  });

  // removeStaffMember makes two sequential .select() calls on school_staff
  // when the target is an owner: first the target's own staff_role (single
  // row), then an owner headcount for the school (count query). Track call
  // order explicitly rather than parsing the select() column string.
  function makeSchoolStaffSequence(targetStaffRole: string, ownerCount: number) {
    let selectCalls = 0;
    return {
      select: () => {
        selectCalls++;
        if (selectCalls === 1) {
          return { eq: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { staff_role: targetStaffRole } }) }) }) };
        }
        return { eq: () => ({ eq: () => Promise.resolve({ count: ownerCount }) }) };
      },
      delete: () => ({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    };
  }

  it("blocks removing the last owner", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("owner");
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "school-1" } as never);
    const adminMock = makeAdminClient();
    const schoolStaffMock = makeSchoolStaffSequence("owner", 1);
    adminMock.from = vi.fn((table: string) => (table === "school_staff" ? schoolStaffMock : chain({ data: null, error: null })));
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await removeStaffMember("target-1");
    expect(result.error).toBe("A school must have at least one School Admin");
  });

  it("allows removing a non-owner staff member", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("owner");
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "school-1" } as never);
    const adminMock = makeAdminClient();
    const schoolStaffMock = makeSchoolStaffSequence("teacher", 1);
    const deleteMock = vi.spyOn(schoolStaffMock, "delete");
    adminMock.from = vi.fn((table: string) => (table === "school_staff" ? schoolStaffMock : chain({ data: null, error: null })));
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);
    const result = await removeStaffMember("target-1");
    expect(result.error).toBeNull();
    expect(deleteMock).toHaveBeenCalled();
  });
});

// ── uploadSchoolLogo ──────────────────────────────────────────────────────────

describe("uploadSchoolLogo", () => {
  it("rejects when the schoolId argument doesn't match the caller's own school (IDOR guard)", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("owner");
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "my-school" } as never);
    const adminMock = makeAdminClient();
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);

    const formData = new FormData();
    formData.set("logo", new File(["x"], "logo.png", { type: "image/png" }));
    const result = await uploadSchoolLogo("someone-elses-school", formData);

    expect(result.error).toBe("Unauthorized");
    expect(adminMock.functions.invoke).not.toHaveBeenCalled(); // sanity: no admin work attempted before the check
  });

  it("proceeds when schoolId matches the caller's own school", async () => {
    vi.mocked(getStaffRole).mockResolvedValue("owner");
    vi.mocked(getStaffSchool).mockResolvedValue({ id: "my-school" } as never);
    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const adminMock = makeAdminClient();
    (adminMock as unknown as { storage: unknown }).storage = {
      from: () => ({
        upload: uploadMock,
        getPublicUrl: () => ({ data: { publicUrl: "https://example.com/logo.png" } }),
      }),
    };
    vi.mocked(createAdminClient).mockReturnValue(adminMock as never);

    const formData = new FormData();
    formData.set("logo", new File(["x"], "logo.png", { type: "image/png" }));
    const result = await uploadSchoolLogo("my-school", formData);

    expect(result.error).toBeNull();
    expect(uploadMock).toHaveBeenCalled();
  });
});

// ── MFA step-up on student removal/deletion ──────────────────────────────────

describe("removeStudentFromClass / deleteStudentAccount MFA gating", () => {
  it("removeStudentFromClass is blocked when MFA is enrolled but the session hasn't stepped up", async () => {
    vi.mocked(needsMfaStepUp).mockResolvedValue(true);
    const result = await removeStudentFromClass("class-1", "student-1");
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
    expect(verifyClassOwnership).not.toHaveBeenCalled();
  });

  it("deleteStudentAccount is blocked when MFA is enrolled but the session hasn't stepped up", async () => {
    vi.mocked(needsMfaStepUp).mockResolvedValue(true);
    const result = await deleteStudentAccount("student-1");
    expect(result.error).toBe("Please verify your authenticator app code, then try again.");
    expect(verifyStudentAccess).not.toHaveBeenCalled();
  });
});

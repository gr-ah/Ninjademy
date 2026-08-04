import { describe, it, expect } from "vitest";
import {
  verifyStudentAccess,
  verifyClassOwnership,
  getStaffSchool,
  getStaffRole,
  getClassesForSchool,
  getRosterForClass,
  getAllSchoolsWithRosters,
  isStudentSchoolDisabled,
  isStudentSchoolPendingApproval,
  hasClassMembership,
} from "@/lib/queries/schools";

// Chainable mock resolving to `result` from whichever terminal method
// (.single()/.limit()/await) the code under test actually calls.
function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    eq: () => self,
    order: () => self,
    limit: () => Promise.resolve(result),
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result).then(res, rej),
  };
  return self;
}

function makeSupabase(tableResults: Record<string, unknown>) {
  return {
    from: (table: string) => {
      if (!(table in tableResults)) throw new Error(`unexpected table ${table}`);
      return chain(tableResults[table]);
    },
  } as unknown as Parameters<typeof verifyStudentAccess>[0];
}

describe("verifyStudentAccess", () => {
  it("returns false when the caller has no school", async () => {
    const supabase = makeSupabase({ school_staff: { data: null } });
    expect(await verifyStudentAccess(supabase, "student-1", "staff-1")).toBe(false);
  });

  it("returns true when the student is rostered in one of the staff's school's classes", async () => {
    const supabase = makeSupabase({
      school_staff: { data: { school_id: "school-1" } },
      class_students: { data: [{ class_id: "class-1" }] },
    });
    expect(await verifyStudentAccess(supabase, "student-1", "staff-1")).toBe(true);
  });

  it("returns false when the student isn't in any of the staff's classes", async () => {
    const supabase = makeSupabase({
      school_staff: { data: { school_id: "school-1" } },
      class_students: { data: [] },
    });
    expect(await verifyStudentAccess(supabase, "student-1", "staff-1")).toBe(false);
  });
});

describe("verifyClassOwnership", () => {
  it("returns false when the caller has no school", async () => {
    const supabase = makeSupabase({ school_staff: { data: null } });
    expect(await verifyClassOwnership(supabase, "class-1", "staff-1")).toBe(false);
  });

  it("returns true when the class belongs to the staff's school", async () => {
    const supabase = makeSupabase({
      school_staff: { data: { school_id: "school-1" } },
      classes: { data: { id: "class-1" } },
    });
    expect(await verifyClassOwnership(supabase, "class-1", "staff-1")).toBe(true);
  });

  it("returns false when the class belongs to a different school", async () => {
    const supabase = makeSupabase({
      school_staff: { data: { school_id: "school-1" } },
      classes: { data: null },
    });
    expect(await verifyClassOwnership(supabase, "class-1", "staff-1")).toBe(false);
  });
});

describe("getStaffSchool", () => {
  it("returns null when the user has no school_staff row", async () => {
    const supabase = makeSupabase({ school_staff: { data: null } });
    expect(await getStaffSchool(supabase, "staff-1")).toBeNull();
  });

  it("maps the joined school row to the School type", async () => {
    const supabase = makeSupabase({
      school_staff: {
        data: {
          schools: {
            id: "school-1",
            name: "Lincoln Elementary",
            logo_url: null,
            accent_color: "#4ade80",
            created_by: "staff-1",
            created_at: "2026-01-01T00:00:00Z",
          },
        },
      },
    });
    const school = await getStaffSchool(supabase, "staff-1");
    expect(school).toEqual({
      id: "school-1",
      name: "Lincoln Elementary",
      logoUrl: null,
      accentColor: "#4ade80",
      createdBy: "staff-1",
      createdAt: "2026-01-01T00:00:00Z",
    });
  });
});

describe("getStaffSchool disabledAt/approvedAt mapping", () => {
  it("maps a non-null disabled_at to disabledAt", async () => {
    const supabase = makeSupabase({
      school_staff: {
        data: {
          schools: {
            id: "school-1",
            name: "Lincoln Elementary",
            logo_url: null,
            accent_color: null,
            created_by: "staff-1",
            created_at: "2026-01-01T00:00:00Z",
            disabled_at: "2026-02-01T00:00:00Z",
            approved_at: null,
          },
        },
      },
    });
    const school = await getStaffSchool(supabase, "staff-1");
    expect(school?.disabledAt).toBe("2026-02-01T00:00:00Z");
  });

  it("maps a non-null approved_at to approvedAt", async () => {
    const supabase = makeSupabase({
      school_staff: {
        data: {
          schools: {
            id: "school-1",
            name: "Lincoln Elementary",
            logo_url: null,
            accent_color: null,
            created_by: "staff-1",
            created_at: "2026-01-01T00:00:00Z",
            disabled_at: null,
            approved_at: "2026-02-01T00:00:00Z",
          },
        },
      },
    });
    const school = await getStaffSchool(supabase, "staff-1");
    expect(school?.approvedAt).toBe("2026-02-01T00:00:00Z");
  });
});

describe("isStudentSchoolDisabled", () => {
  it("returns false when the student has no rostered classes", async () => {
    const supabase = makeSupabase({ class_students: { data: [] } });
    expect(await isStudentSchoolDisabled(supabase, "student-1")).toBe(false);
  });

  it("returns false when every rostered school is active", async () => {
    const supabase = makeSupabase({
      class_students: { data: [{ classes: { schools: { disabled_at: null } } }] },
    });
    expect(await isStudentSchoolDisabled(supabase, "student-1")).toBe(false);
  });

  it("returns true when any rostered school is disabled", async () => {
    const supabase = makeSupabase({
      class_students: {
        data: [
          { classes: { schools: { disabled_at: null } } },
          { classes: { schools: { disabled_at: "2026-02-01T00:00:00Z" } } },
        ],
      },
    });
    expect(await isStudentSchoolDisabled(supabase, "student-1")).toBe(true);
  });
});

describe("isStudentSchoolPendingApproval", () => {
  it("returns false when the student has no rostered classes", async () => {
    const supabase = makeSupabase({ class_students: { data: [] } });
    expect(await isStudentSchoolPendingApproval(supabase, "student-1")).toBe(false);
  });

  it("returns false when every rostered school is approved", async () => {
    const supabase = makeSupabase({
      class_students: { data: [{ classes: { schools: { approved_at: "2026-01-01T00:00:00Z" } } }] },
    });
    expect(await isStudentSchoolPendingApproval(supabase, "student-1")).toBe(false);
  });

  it("returns true when any rostered school is not yet approved", async () => {
    const supabase = makeSupabase({
      class_students: {
        data: [
          { classes: { schools: { approved_at: "2026-01-01T00:00:00Z" } } },
          { classes: { schools: { approved_at: null } } },
        ],
      },
    });
    expect(await isStudentSchoolPendingApproval(supabase, "student-1")).toBe(true);
  });
});

describe("hasClassMembership", () => {
  it("returns false when the student has no class_students row", async () => {
    const supabase = makeSupabase({ class_students: { data: [] } });
    expect(await hasClassMembership(supabase, "student-1")).toBe(false);
  });

  it("returns true when the student is rostered to at least one class", async () => {
    const supabase = makeSupabase({ class_students: { data: [{ class_id: "class-1" }] } });
    expect(await hasClassMembership(supabase, "student-1")).toBe(true);
  });
});

describe("getStaffRole", () => {
  it("returns null when the user has no school_staff row", async () => {
    const supabase = makeSupabase({ school_staff: { data: null } });
    expect(await getStaffRole(supabase, "staff-1")).toBeNull();
  });

  it("returns the staff_role", async () => {
    const supabase = makeSupabase({ school_staff: { data: { staff_role: "owner" } } });
    expect(await getStaffRole(supabase, "staff-1")).toBe("owner");
  });
});

describe("getClassesForSchool", () => {
  it("extracts studentCount from the class_students count aggregate, defaulting to 0", async () => {
    const supabase = makeSupabase({
      classes: {
        data: [
          {
            id: "class-1",
            school_id: "school-1",
            name: "Room 4",
            grade: "5th Grade",
            division: "Section A",
            leaderboard_enabled: true,
            created_at: "2026-01-01T00:00:00Z",
            class_students: [{ count: 3 }],
          },
          {
            id: "class-2",
            school_id: "school-1",
            name: "Room 5",
            grade: null,
            division: null,
            leaderboard_enabled: false,
            created_at: "2026-01-02T00:00:00Z",
            class_students: [],
          },
        ],
      },
    });
    const classes = await getClassesForSchool(supabase, "school-1");
    expect(classes[0]).toMatchObject({
      id: "class-1",
      studentCount: 3,
      leaderboardEnabled: true,
      grade: "5th Grade",
      division: "Section A",
    });
    expect(classes[1]).toMatchObject({
      id: "class-2",
      studentCount: 0,
      leaderboardEnabled: false,
      grade: null,
      division: null,
    });
  });
});

describe("getAllSchoolsWithRosters", () => {
  it("composes staff, classes, and roster per school", async () => {
    const supabase = makeSupabase({
      schools: {
        data: [
          {
            id: "school-1",
            name: "Lincoln Elementary",
            logo_url: null,
            accent_color: null,
            address: null,
            country: null,
            created_by: null,
            created_at: "2026-01-01T00:00:00Z",
          },
        ],
      },
      school_staff: {
        data: [
          {
            school_id: "school-1",
            user_id: "staff-1",
            staff_role: "owner",
            created_at: "2026-01-01T00:00:00Z",
            users: { name: "Jamie Lin", email: "jamie@lincoln.edu" },
          },
        ],
      },
      classes: {
        data: [
          {
            id: "class-1",
            school_id: "school-1",
            name: "Room 4",
            floor: null,
            building: null,
            created_at: "2026-01-01T00:00:00Z",
            class_students: [{ count: 1 }],
          },
        ],
      },
      class_students: {
        data: [
          {
            student: {
              id: "student-1",
              name: "Ava Chen",
              username: "ava_chen",
              paused: false,
              leaderboard_opt_out: false,
              hints_disabled: false,
              created_at: "2026-01-01T00:00:00Z",
            },
          },
        ],
      },
    });

    const result = await getAllSchoolsWithRosters(supabase);
    expect(result).toHaveLength(1);
    expect(result[0]?.school.name).toBe("Lincoln Elementary");
    expect(result[0]?.staff).toEqual([
      {
        schoolId: "school-1",
        userId: "staff-1",
        name: "Jamie Lin",
        email: "jamie@lincoln.edu",
        staffRole: "owner",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);
    expect(result[0]?.classGroups).toHaveLength(1);
    expect(result[0]?.classGroups[0]?.class.name).toBe("Room 4");
    expect(result[0]?.classGroups[0]?.students).toEqual([
      {
        id: "student-1",
        name: "Ava Chen",
        username: "ava_chen",
        classId: "class-1",
        paused: false,
        leaderboardOptOut: false,
        hintsDisabled: false,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);
  });

  it("returns an empty array when there are no schools", async () => {
    const supabase = makeSupabase({ schools: { data: [] } });
    expect(await getAllSchoolsWithRosters(supabase)).toEqual([]);
  });
});

describe("getRosterForClass", () => {
  it("maps joined student rows and defaults nullable flags to false", async () => {
    const supabase = makeSupabase({
      class_students: {
        data: [
          {
            student: {
              id: "student-1",
              name: "Ava Chen",
              username: "ava_chen",
              paused: null,
              leaderboard_opt_out: null,
              hints_disabled: true,
              created_at: "2026-01-01T00:00:00Z",
            },
          },
        ],
      },
    });
    const roster = await getRosterForClass(supabase, "class-1");
    expect(roster).toEqual([
      {
        id: "student-1",
        name: "Ava Chen",
        username: "ava_chen",
        classId: "class-1",
        paused: false,
        leaderboardOptOut: false,
        hintsDisabled: true,
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);
  });

  it("filters out rows whose joined student is null", async () => {
    const supabase = makeSupabase({
      class_students: { data: [{ student: null }] },
    });
    const roster = await getRosterForClass(supabase, "class-1");
    expect(roster).toEqual([]);
  });
});

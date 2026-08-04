import type { SupabaseClient } from "@supabase/supabase-js";
import type { School, SchoolClass, SchoolStaffMember, SchoolStaffRole, StudentRosterRow } from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type SchoolRow = {
  id: string;
  name: string;
  logo_url: string | null;
  accent_color: string | null;
  address: string | null;
  country: string | null;
  created_by: string | null;
  created_at: string;
  disabled_at: string | null;
  approved_at: string | null;
};

const SCHOOL_COLUMNS =
  "id, name, logo_url, accent_color, address, country, created_by, created_at, disabled_at, approved_at";

function toSchool(row: SchoolRow): School {
  return {
    id: row.id,
    name: row.name,
    logoUrl: row.logo_url,
    accentColor: row.accent_color,
    address: row.address,
    country: row.country,
    createdBy: row.created_by,
    createdAt: row.created_at,
    disabledAt: row.disabled_at,
    approvedAt: row.approved_at,
  };
}

// school_staff.user_id is a primary key — an educator belongs to at most one
// school, so this resolves directly without a schoolId parameter.
export async function getStaffSchool(supabase: DBClient, staffUserId: string): Promise<School | null> {
  const { data } = await supabase
    .from("school_staff")
    .select(`schools(${SCHOOL_COLUMNS})`)
    .eq("user_id", staffUserId)
    .single();
  const row = (data as { schools: SchoolRow | null } | null)?.schools ?? null;
  return row ? toSchool(row) : null;
}

// Admin-only directory search — caller must use the service-role client
// (schools has no authenticated SELECT-all policy; staff can only read their
// own school). No server-side query param: AdminSchoolsView filters
// client-side over the full list, same pattern as admin-users-split-view.
// A server-side search would need to escape PostgREST .or() filter syntax
// (commas, parens) out of the query first — not worth the complexity until
// the school count actually needs it.
export async function getAllSchools(admin: DBClient): Promise<School[]> {
  const { data } = await admin.from("schools").select(SCHOOL_COLUMNS).order("created_at", { ascending: false });
  return ((data ?? []) as SchoolRow[]).map(toSchool);
}

export async function getStaffRole(supabase: DBClient, staffUserId: string): Promise<SchoolStaffRole | null> {
  const { data } = await supabase
    .from("school_staff")
    .select("staff_role")
    .eq("user_id", staffUserId)
    .single();
  return (data as { staff_role: SchoolStaffRole } | null)?.staff_role ?? null;
}

type ClassRow = {
  id: string;
  school_id: string;
  name: string;
  floor: string | null;
  building: string | null;
  grade: string | null;
  division: string | null;
  leaderboard_enabled: boolean;
  created_at: string;
  class_students: { count: number }[];
};

function toSchoolClass(row: ClassRow): SchoolClass {
  return {
    id: row.id,
    schoolId: row.school_id,
    name: row.name,
    floor: row.floor,
    building: row.building,
    grade: row.grade,
    division: row.division,
    studentCount: row.class_students?.[0]?.count ?? 0,
    leaderboardEnabled: row.leaderboard_enabled,
    createdAt: row.created_at,
  };
}

export async function getClassesForSchool(supabase: DBClient, schoolId: string): Promise<SchoolClass[]> {
  const { data } = await supabase
    .from("classes")
    .select("id, school_id, name, floor, building, grade, division, leaderboard_enabled, created_at, class_students(count)")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as ClassRow[]).map(toSchoolClass);
}

type RosterRow = {
  student: {
    id: string;
    name: string | null;
    username: string | null;
    paused: boolean | null;
    leaderboard_opt_out: boolean | null;
    hints_disabled: boolean | null;
    created_at: string;
  } | null;
};

export async function getRosterForClass(supabase: DBClient, classId: string): Promise<StudentRosterRow[]> {
  const { data } = await supabase
    .from("class_students")
    .select("added_at, student:student_id(id, name, username, paused, leaderboard_opt_out, hints_disabled, created_at)")
    .eq("class_id", classId)
    .order("added_at", { ascending: true });
  return ((data ?? []) as unknown as RosterRow[])
    .filter((row): row is RosterRow & { student: NonNullable<RosterRow["student"]> } => row.student !== null)
    .map((row) => ({
      id: row.student.id,
      name: row.student.name ?? "",
      username: row.student.username,
      classId,
      paused: row.student.paused ?? false,
      leaderboardOptOut: row.student.leaderboard_opt_out ?? false,
      hintsDisabled: row.student.hints_disabled ?? false,
      createdAt: row.student.created_at,
    }));
}

type StaffJoinRow = {
  school_id: string;
  user_id: string;
  staff_role: SchoolStaffRole;
  created_at: string;
  users: { name: string | null; email: string } | null;
};

export async function getStaffMembers(supabase: DBClient, schoolId: string): Promise<SchoolStaffMember[]> {
  const { data } = await supabase
    .from("school_staff")
    .select("school_id, user_id, staff_role, created_at, users:user_id(name, email)")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as unknown as StaffJoinRow[]).map((row) => ({
    schoolId: row.school_id,
    userId: row.user_id,
    name: row.users?.name ?? "",
    email: row.users?.email ?? "",
    staffRole: row.staff_role,
    createdAt: row.created_at,
  }));
}

export interface PendingStaffInvite {
  id: string;
  email: string;
  staffRole: SchoolStaffRole;
}

// pending_school_staff_invite has RLS enabled with no policies (service-role
// only, see migration 065) — callers must pass an admin client, not the
// regular request-scoped one.
export async function getPendingStaffInvites(admin: DBClient, schoolId: string): Promise<PendingStaffInvite[]> {
  const { data } = await admin
    .from("pending_school_staff_invite")
    .select("id, email, staff_role")
    .eq("school_id", schoolId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  return ((data ?? []) as { id: string; email: string; staff_role: SchoolStaffRole }[]).map((row) => ({
    id: row.id,
    email: row.email,
    staffRole: row.staff_role,
  }));
}

// Two-hop ownership check (student -> class_students -> classes -> school_id),
// done as two explicit round-trips rather than a single embedded query since
// PostgREST can't embed school_staff under classes directly (both reference
// schools, but neither references the other). Mirrors verifyChildOwnership's
// explicit-filter style rather than relying solely on RLS.
export async function verifyStudentAccess(
  supabase: DBClient,
  studentId: string,
  staffUserId: string
): Promise<boolean> {
  const { data: staffRow } = await supabase
    .from("school_staff")
    .select("school_id")
    .eq("user_id", staffUserId)
    .single();
  if (!staffRow) return false;
  const schoolId = (staffRow as { school_id: string }).school_id;

  const { data } = await supabase
    .from("class_students")
    .select("class_id, classes!inner(school_id)")
    .eq("student_id", studentId)
    .eq("classes.school_id", schoolId)
    .limit(1);
  return !!data && data.length > 0;
}

type RosteredSchoolRow = { classes: { schools: { disabled_at: string | null } | null } | null };

// Unlike verifyStudentAccess's two-hop staff check, this follows a single
// direct FK chain (class_students -> classes -> schools) so PostgREST can
// embed it in one round trip. Used by getProfile() to gate a rostered
// student's access the same way `paused` already does.
export async function isStudentSchoolDisabled(supabase: DBClient, studentId: string): Promise<boolean> {
  const { data } = await supabase
    .from("class_students")
    .select("classes(schools(disabled_at))")
    .eq("student_id", studentId);
  return ((data ?? []) as unknown as RosteredSchoolRow[]).some((row) => !!row.classes?.schools?.disabled_at);
}

type RosteredSchoolApprovalRow = { classes: { schools: { approved_at: string | null } | null } | null };

// Same shape as isStudentSchoolDisabled, checking the opposite polarity:
// true (blocked) when the rostered school has NOT been approved yet
// (approved_at IS NULL), including the no-schools-at-all case (empty data).
export async function isStudentSchoolPendingApproval(supabase: DBClient, studentId: string): Promise<boolean> {
  const { data } = await supabase
    .from("class_students")
    .select("classes(schools(approved_at))")
    .eq("student_id", studentId);
  return ((data ?? []) as unknown as RosteredSchoolApprovalRow[]).some(
    (row) => !row.classes?.schools?.approved_at
  );
}

// True when a student has been rostered to any class at all — distinguishes
// a school-managed student (created by a teacher, never asked for a birth
// date) from a genuine self-signup student who hasn't completed onboarding
// yet. Both otherwise look identical: role "student", parent_id null,
// birth_month/birth_year null.
export async function hasClassMembership(supabase: DBClient, studentId: string): Promise<boolean> {
  const { data } = await supabase
    .from("class_students")
    .select("class_id")
    .eq("student_id", studentId)
    .limit(1);
  return !!data?.length;
}

export interface SchoolWithRoster {
  school: School;
  staff: SchoolStaffMember[];
  classGroups: { class: SchoolClass; students: StudentRosterRow[] }[];
}

// Admin oversight view: every school with its staff and class rosters,
// composed from the same per-school queries the educator's own dashboard
// uses. Fine as N+1-per-school here — this is a single admin-page load, not
// a hot path, and schools has no authenticated SELECT-all policy so the
// service-role client is required regardless.
export async function getAllSchoolsWithRosters(admin: DBClient): Promise<SchoolWithRoster[]> {
  const schools = await getAllSchools(admin);
  return Promise.all(
    schools.map(async (school) => {
      const [staff, classes] = await Promise.all([
        getStaffMembers(admin, school.id),
        getClassesForSchool(admin, school.id),
      ]);
      const classGroups = await Promise.all(
        classes.map(async (schoolClass) => ({
          class: schoolClass,
          students: await getRosterForClass(admin, schoolClass.id),
        }))
      );
      return { school, staff, classGroups };
    })
  );
}

export async function verifyClassOwnership(
  supabase: DBClient,
  classId: string,
  staffUserId: string
): Promise<boolean> {
  const { data: staffRow } = await supabase
    .from("school_staff")
    .select("school_id")
    .eq("user_id", staffUserId)
    .single();
  if (!staffRow) return false;

  const { data } = await supabase
    .from("classes")
    .select("id")
    .eq("id", classId)
    .eq("school_id", (staffRow as { school_id: string }).school_id)
    .single();
  return !!data;
}

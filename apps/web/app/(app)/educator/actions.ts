"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { Subject, SchoolStaffRole, BulkImportResultRow } from "@ninjademy/types";
import {
  verifyStudentAccess,
  verifyClassOwnership,
  getStaffSchool,
  getStaffRole,
} from "@/lib/queries/schools";
import { resetSubjectLevel } from "@/lib/queries/subject-levels";
import { needsMfaStepUp } from "@/lib/mfa";
import { MAX_BULK_IMPORT_ROWS } from "@/lib/csv";
import {
  createStudentAccountCore,
  generateTemporaryPassword,
  type StartingLevels,
  type CreateStudentResult,
} from "@/lib/student-account";

const MFA_STEP_UP_ERROR = "Please verify your authenticator app code, then try again.";
// schoolDisabled is resolved by getProfile() (apps/web/lib/auth.ts) and
// already blocks every (app) page render (app/(app)/layout.tsx), but that's
// a UI-layer redirect only — it never stopped a direct action/API call. Every
// mutation below re-checks it explicitly so a disabled school truly can't be
// modified through any path, not just the dashboard. Deliberately does NOT
// check schoolPendingApproval — per getProfile()'s own contract, staff keep
// full access to set up their school while pending; only students are gated
// on that (see (kid)/dashboard and (kid)/play/* routes).
const SCHOOL_DISABLED_ERROR = "Your school's access has been disabled. Contact Ninjademy support for help.";
// Matches the schools/classes name CHECK constraints added in
// 068_school_class_name_length.sql — enforced here too so a too-long name
// surfaces as a friendly error instead of a raw Postgres constraint message.
const MAX_NAME_LENGTH = 100;
// Matches 069_school_address_class_location.sql's CHECK constraints.
const MAX_ADDRESS_LENGTH = 300;
const MAX_COUNTRY_LENGTH = 100;
const MAX_FLOOR_LENGTH = 50;
const MAX_BUILDING_LENGTH = 100;
// Matches 073_class_grade_division.sql's CHECK constraints.
const MAX_GRADE_LENGTH = 30;
const MAX_DIVISION_LENGTH = 50;

// See parent/actions.ts's identical helper for the fail-closed rationale —
// these actions are the destructive/sensitive mutations, called far less
// often than a page load, so rejecting on an unexpected MFA-check error is
// the safer default.
async function blockedByMfaStepUp(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  try {
    return await needsMfaStepUp(supabase);
  } catch {
    return true;
  }
}

// ── School lifecycle ────────────────────────────────────────────────────────

export async function createSchoolAndUpgrade(name: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  if (profile.role === "admin") return { error: "Not available for admin accounts" };
  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Enter a school name" };
  if (trimmedName.length > MAX_NAME_LENGTH) return { error: `School name must be ${MAX_NAME_LENGTH} characters or fewer` };

  // Check actual school_staff membership rather than role === "educator":
  // an educator can end up with no school (e.g. removed as the last staff
  // member of one) and must still be able to start a new one.
  const supabase = await createClient();
  const existingSchool = await getStaffSchool(supabase, profile.id);
  if (existingSchool) return { error: "You already manage a school" };

  const admin = createAdminClient();
  const { data: school, error: schoolError } = await admin
    .from("schools")
    .insert({ name: trimmedName, created_by: profile.id })
    .select("id")
    .single();
  if (schoolError || !school) return { error: "Failed to create school" };

  const schoolId = (school as { id: string }).id;
  const { error: staffError } = await admin
    .from("school_staff")
    .insert({ user_id: profile.id, school_id: schoolId, staff_role: "owner" });
  if (staffError) {
    await admin.from("schools").delete().eq("id", schoolId);
    return { error: "Failed to create school" };
  }

  const { error: roleError } = await admin.from("users").update({ role: "educator" }).eq("id", profile.id);
  if (roleError) return { error: "Failed to update account role" };

  // Best-effort email; the school is already created, so don't fail on send.
  await admin.functions.invoke("notify-school-signup", {
    body: { schoolName: trimmedName, creatorEmail: profile.email },
  });

  revalidatePath("/educator");
  return { error: null };
}

export async function updateSchoolBranding(
  schoolId: string,
  name: string,
  accentColor: string | null,
  address: string | null,
  country: string | null
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const role = await getStaffRole(supabase, profile.id);
  if (role !== "owner") return { error: "Only the School Admin can update branding" };

  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Enter a school name" };
  if (trimmedName.length > MAX_NAME_LENGTH) return { error: `School name must be ${MAX_NAME_LENGTH} characters or fewer` };
  if (accentColor && !/^#[0-9a-fA-F]{6}$/.test(accentColor)) return { error: "Enter a valid hex color" };

  const trimmedAddress = address?.trim() || null;
  if (trimmedAddress && trimmedAddress.length > MAX_ADDRESS_LENGTH) {
    return { error: `Address must be ${MAX_ADDRESS_LENGTH} characters or fewer` };
  }
  const trimmedCountry = country?.trim() || null;
  if (trimmedCountry && trimmedCountry.length > MAX_COUNTRY_LENGTH) {
    return { error: `Country must be ${MAX_COUNTRY_LENGTH} characters or fewer` };
  }

  const { error } = await supabase
    .from("schools")
    .update({ name: trimmedName, accent_color: accentColor, address: trimmedAddress, country: trimmedCountry })
    .eq("id", schoolId);
  if (error) return { error: error.message };
  revalidatePath("/educator");
  return { error: null };
}

export async function uploadSchoolLogo(
  schoolId: string,
  formData: FormData
): Promise<{ error: string | null; url?: string }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const role = await getStaffRole(supabase, profile.id);
  if (role !== "owner") return { error: "Only the School Admin can update branding" };
  // getStaffRole only confirms the caller owns *a* school — everything below
  // runs through the admin client (bypasses RLS), so schoolId must be
  // checked explicitly or an owner could overwrite a different school's logo.
  const school = await getStaffSchool(supabase, profile.id);
  if (!school || school.id !== schoolId) return { error: "Unauthorized" };

  const file = formData.get("logo");
  if (!(file instanceof File)) return { error: "No file provided" };
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    return { error: "Logo must be a PNG, JPEG, or WEBP image" };
  }
  if (file.size > 2 * 1024 * 1024) return { error: "Logo must be under 2MB" };

  const admin = createAdminClient();
  const ext = file.name.split(".").pop() ?? "png";
  // Stable path per school (not a fresh UUID per upload) + upsert: true —
  // a rebrand replaces the existing object instead of leaving the old one
  // orphaned in Storage forever.
  const path = `${schoolId}/logo.${ext}`;
  const { error: uploadError } = await admin.storage
    .from("school-logos")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (uploadError) return { error: "Failed to upload logo" };

  const { data: publicUrlData } = admin.storage.from("school-logos").getPublicUrl(path);
  // Cache-bust so the new logo shows immediately — the path is stable, so a
  // client/CDN cache keyed on URL alone would otherwise keep serving the old image.
  const url = `${publicUrlData.publicUrl}?v=${Date.now()}`;

  const { error: updateError } = await admin.from("schools").update({ logo_url: url }).eq("id", schoolId);
  if (updateError) return { error: "Failed to save logo" };

  revalidatePath("/educator");
  return { error: null, url };
}

// ── Educator's own account ──────────────────────────────────────────────────

export async function updateEducatorName(name: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.from("users").update({ name }).eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/educator/settings");
  return { error: null };
}

export async function updateEducatorEmail(email: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const { error } = await supabase.auth.updateUser({ email });
  if (error) return { error: error.message };
  return { error: null };
}

// ── Classes ──────────────────────────────────────────────────────────────────

export async function createClass(
  name: string,
  floor?: string | null,
  building?: string | null,
  grade?: string | null,
  division?: string | null
): Promise<{ error: string | null; classId?: string }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) return { error: "Create a school first" };
  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Enter a class name" };
  if (trimmedName.length > MAX_NAME_LENGTH) return { error: `Class name must be ${MAX_NAME_LENGTH} characters or fewer` };

  const trimmedFloor = floor?.trim() || null;
  if (trimmedFloor && trimmedFloor.length > MAX_FLOOR_LENGTH) {
    return { error: `Floor must be ${MAX_FLOOR_LENGTH} characters or fewer` };
  }
  const trimmedBuilding = building?.trim() || null;
  if (trimmedBuilding && trimmedBuilding.length > MAX_BUILDING_LENGTH) {
    return { error: `Building must be ${MAX_BUILDING_LENGTH} characters or fewer` };
  }
  const trimmedGrade = grade?.trim() || null;
  if (trimmedGrade && trimmedGrade.length > MAX_GRADE_LENGTH) {
    return { error: `Grade must be ${MAX_GRADE_LENGTH} characters or fewer` };
  }
  const trimmedDivision = division?.trim() || null;
  if (trimmedDivision && trimmedDivision.length > MAX_DIVISION_LENGTH) {
    return { error: `Division must be ${MAX_DIVISION_LENGTH} characters or fewer` };
  }

  const { data, error } = await supabase
    .from("classes")
    .insert({
      school_id: school.id,
      name: trimmedName,
      floor: trimmedFloor,
      building: trimmedBuilding,
      grade: trimmedGrade,
      division: trimmedDivision,
      created_by: profile.id,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Failed to create class" };
  revalidatePath("/educator/dashboard");
  return { error: null, classId: (data as { id: string }).id };
}

export async function updateClass(
  classId: string,
  name: string,
  floor?: string | null,
  building?: string | null,
  grade?: string | null,
  division?: string | null
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) return { error: "Not your class" };
  const trimmedName = name.trim();
  if (!trimmedName) return { error: "Enter a class name" };
  if (trimmedName.length > MAX_NAME_LENGTH) return { error: `Class name must be ${MAX_NAME_LENGTH} characters or fewer` };

  const trimmedFloor = floor?.trim() || null;
  if (trimmedFloor && trimmedFloor.length > MAX_FLOOR_LENGTH) {
    return { error: `Floor must be ${MAX_FLOOR_LENGTH} characters or fewer` };
  }
  const trimmedBuilding = building?.trim() || null;
  if (trimmedBuilding && trimmedBuilding.length > MAX_BUILDING_LENGTH) {
    return { error: `Building must be ${MAX_BUILDING_LENGTH} characters or fewer` };
  }
  const trimmedGrade = grade?.trim() || null;
  if (trimmedGrade && trimmedGrade.length > MAX_GRADE_LENGTH) {
    return { error: `Grade must be ${MAX_GRADE_LENGTH} characters or fewer` };
  }
  const trimmedDivision = division?.trim() || null;
  if (trimmedDivision && trimmedDivision.length > MAX_DIVISION_LENGTH) {
    return { error: `Division must be ${MAX_DIVISION_LENGTH} characters or fewer` };
  }

  const { error } = await supabase
    .from("classes")
    .update({
      name: trimmedName,
      floor: trimmedFloor,
      building: trimmedBuilding,
      grade: trimmedGrade,
      division: trimmedDivision,
    })
    .eq("id", classId);
  if (error) return { error: error.message };
  revalidatePath("/educator/dashboard");
  revalidatePath(`/educator/classes/${classId}`);
  return { error: null };
}

export async function setClassLeaderboardEnabled(classId: string, enabled: boolean): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) return { error: "Not your class" };

  const { error } = await supabase.from("classes").update({ leaderboard_enabled: enabled }).eq("id", classId);
  if (error) return { error: error.message };
  revalidatePath(`/educator/classes/${classId}`);
  return { error: null };
}

export async function deleteClass(classId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) return { error: "Not your class" };

  const { error } = await supabase.from("classes").delete().eq("id", classId);
  if (error) return { error: error.message };
  revalidatePath("/educator/dashboard");
  return { error: null };
}

// ── Roster ───────────────────────────────────────────────────────────────────

export async function createStudentAccount(
  classId: string,
  name: string,
  recoveryEmail?: string,
  startingLevels?: StartingLevels
): Promise<CreateStudentResult> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  if (profile.role !== "educator") return { error: "Not an educator account" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) return { error: "Not your class" };

  const admin = createAdminClient();
  const result = await createStudentAccountCore(admin, classId, name, recoveryEmail, startingLevels);
  if (!result.error) revalidatePath(`/educator/classes/${classId}`);
  return result;
}

// Never throws — always returns one result row per input row, even when the
// whole batch fails auth/ownership checks, so the UI can render a 1:1 table.
export async function bulkCreateStudents(
  classId: string,
  rows: { name: string; recoveryEmail?: string; startingLevels?: StartingLevels }[]
): Promise<BulkImportResultRow[]> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") {
    return rows.map((row, rowIndex) => ({ rowIndex, name: row.name, status: "error", error: "Unauthorized" }));
  }
  if (profile.schoolDisabled) {
    return rows.map((row, rowIndex) => ({ rowIndex, name: row.name, status: "error", error: SCHOOL_DISABLED_ERROR }));
  }
  if (rows.length > MAX_BULK_IMPORT_ROWS) {
    return rows.map((row, rowIndex) => ({
      rowIndex,
      name: row.name,
      status: "error",
      error: `Batches are limited to ${MAX_BULK_IMPORT_ROWS} students`,
    }));
  }
  const supabase = await createClient();
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) {
    return rows.map((row, rowIndex) => ({ rowIndex, name: row.name, status: "error", error: "Not your class" }));
  }

  const admin = createAdminClient();
  const results: BulkImportResultRow[] = [];
  let rowIndex = 0;
  for (const row of rows) {
    const result = await createStudentAccountCore(admin, classId, row.name, row.recoveryEmail, row.startingLevels);
    results.push(
      result.error
        ? { rowIndex, name: row.name, status: "error", error: result.error }
        : {
            rowIndex,
            name: row.name,
            status: "success",
            ...(result.studentId ? { studentId: result.studentId } : {}),
            ...(result.username ? { username: result.username } : {}),
            ...(result.temporaryPassword ? { temporaryPassword: result.temporaryPassword } : {}),
          }
    );
    rowIndex++;
  }
  revalidatePath(`/educator/classes/${classId}`);
  return results;
}

// Unlinks the student from this class only — the account persists (they
// could be re-added, or belong to another class). Mirrors removeChild's
// soft-unlink branch, not its hard-delete one.
export async function removeStudentFromClass(
  classId: string,
  studentId: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  // Matches parent/actions.ts's removeChild, which gates both its
  // soft-unlink and hard-delete branches behind the same step-up check.
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const owns = await verifyClassOwnership(supabase, classId, profile.id);
  if (!owns) return { error: "Not your class" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("class_students")
    .delete()
    .eq("class_id", classId)
    .eq("student_id", studentId);
  if (error) return { error: error.message };
  revalidatePath(`/educator/classes/${classId}`);
  return { error: null };
}

export async function deleteStudentAccount(studentId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return { error: "Not your student" };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(studentId);
  if (error) return { error: error.message };
  revalidatePath("/educator/dashboard");
  return { error: null };
}

// ── Per-student controls ─────────────────────────────────────────────────────
// No UPDATE RLS policy grants staff write access to `users` (see migration
// 063) — every mutation here goes through the admin client after an explicit
// verifyStudentAccess check, same posture as the roster actions above.

export async function pauseStudent(studentId: string, paused: boolean): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  if (profile.schoolDisabled) return;
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return;
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ paused }).eq("id", studentId);
  if (error) throw new Error(error.message);
  revalidatePath("/educator/dashboard");
}

export async function updateStudentLeaderboardOptOut(studentId: string, optOut: boolean): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  if (profile.schoolDisabled) return;
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return;
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ leaderboard_opt_out: optOut }).eq("id", studentId);
  if (error) throw new Error(error.message);
  revalidatePath("/educator/dashboard");
}

export async function updateStudentHintsDisabled(studentId: string, disabled: boolean): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  if (profile.schoolDisabled) return;
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return;
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ hints_disabled: disabled }).eq("id", studentId);
  if (error) throw new Error(error.message);
  revalidatePath("/educator/dashboard");
}

export async function updateStudentName(studentId: string, name: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return { error: "Not your student" };
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ name }).eq("id", studentId);
  if (error) return { error: error.message };
  revalidatePath("/educator/dashboard");
  revalidatePath(`/educator/students/${studentId}`);
  return { error: null };
}

export async function resetStudentPassword(
  studentId: string
): Promise<{ error: string | null; temporaryPassword?: string }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return { error: "Not your student" };
  const admin = createAdminClient();
  const password = generateTemporaryPassword();
  const { error } = await admin.auth.admin.updateUserById(studentId, { password });
  if (error) return { error: error.message };
  return { error: null, temporaryPassword: password };
}

export async function resetStudentSubjectProgress(studentId: string, subject: Subject): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  if (profile.schoolDisabled) return;
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return;

  // Close any open sessions for this subject first — prevents the student
  // from resuming a stale session and undoing the reset via level-up.
  const admin = createAdminClient();
  await admin
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", studentId)
    .eq("subject", subject)
    .is("ended_at", null);

  const { error } = await resetSubjectLevel(studentId, subject);
  if (error) throw new Error(error.message);
  revalidatePath("/educator/dashboard");
}

export async function resetStudentSessionHistory(studentId: string): Promise<void> {
  const profile = await getProfile();
  if (!profile) return;
  if (profile.schoolDisabled) return;
  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) return;

  const admin = createAdminClient();
  const { error } = await admin.from("game_sessions").delete().eq("user_id", studentId);
  if (error) throw new Error(error.message);
  revalidatePath("/educator/dashboard");
}

// ── Staff / invites ──────────────────────────────────────────────────────────

export async function inviteStaffMember(
  email: string,
  staffRole: SchoolStaffRole
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  // Gated like removeStaffMember/deleteStudentAccount: an invite can grant
  // "owner" (full school control), so it gets the same step-up check as
  // other staff-membership mutations.
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const role = await getStaffRole(supabase, profile.id);
  if (role !== "owner") return { error: "Only the School Admin can invite staff" };
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) return { error: "Unauthorized" };

  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail.includes("@")) return { error: "Enter a valid email" };

  const admin = createAdminClient();
  const token = crypto.randomUUID();
  const { error: insertError } = await admin.from("pending_school_staff_invite").insert({
    token,
    school_id: school.id,
    email: trimmedEmail,
    staff_role: staffRole,
    invited_by: profile.id,
  });
  if (insertError) return { error: "Failed to create invite" };

  // Best-effort email; the invite is already recorded, so don't fail on send.
  await admin.functions.invoke("send-school-invite-email", {
    body: { token, schoolName: school.name, email: trimmedEmail },
  });

  revalidatePath("/educator/staff");
  return { error: null };
}

export async function acceptStaffInvite(token: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Sign in first" };
  if (profile.role === "admin") return { error: "Not available for admin accounts" };

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("pending_school_staff_invite")
    .select("id, school_id, email, staff_role, status, expires_at, invited_by")
    .eq("token", token)
    .single();
  if (!invite) return { error: "Invite not found" };
  const inviteRow = invite as {
    id: string;
    school_id: string;
    email: string;
    staff_role: SchoolStaffRole;
    status: string;
    expires_at: string;
    invited_by: string;
  };
  if (inviteRow.status !== "pending") return { error: "This invite has already been used" };
  if (new Date(inviteRow.expires_at) < new Date()) return { error: "This invite has expired" };
  if (inviteRow.email !== profile.email.toLowerCase()) {
    return { error: "This invite was sent to a different email address" };
  }

  // The invitee's own profile.schoolDisabled reflects whatever school they
  // currently belong to (usually none, for a first-time joiner) — it says
  // nothing about the school being joined here, so that must be checked
  // directly against the invite's target school.
  const { data: targetSchool } = await admin
    .from("schools")
    .select("disabled_at")
    .eq("id", inviteRow.school_id)
    .single();
  if ((targetSchool as { disabled_at: string | null } | null)?.disabled_at) {
    return { error: SCHOOL_DISABLED_ERROR };
  }

  // school_staff.user_id is a primary key — one school per educator. Reject
  // up front with a friendly message rather than surfacing the DB's
  // duplicate-key error.
  const { data: existing } = await admin
    .from("school_staff")
    .select("school_id")
    .eq("user_id", profile.id)
    .single();
  if (existing) return { error: "You already belong to a school" };

  const { error: staffError } = await admin.from("school_staff").insert({
    user_id: profile.id,
    school_id: inviteRow.school_id,
    staff_role: inviteRow.staff_role,
    invited_by: inviteRow.invited_by,
  });
  if (staffError) return { error: "Failed to join school" };

  const { error: roleError } = await admin.from("users").update({ role: "educator" }).eq("id", profile.id);
  if (roleError) return { error: "Failed to update account role" };

  await admin.from("pending_school_staff_invite").update({ status: "accepted" }).eq("id", inviteRow.id);

  revalidatePath("/educator");
  return { error: null };
}

export async function revokeStaffInvite(inviteId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  const role = await getStaffRole(supabase, profile.id);
  if (role !== "owner") return { error: "Only the School Admin can manage invites" };
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) return { error: "Unauthorized" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("pending_school_staff_invite")
    .update({ status: "revoked" })
    .eq("id", inviteId)
    .eq("school_id", school.id);
  if (error) return { error: error.message };
  revalidatePath("/educator/staff");
  return { error: null };
}

export async function removeStaffMember(userId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "educator") return { error: "Unauthorized" };
  if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const role = await getStaffRole(supabase, profile.id);
  if (role !== "owner") return { error: "Only the School Admin can remove staff" };
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) return { error: "Unauthorized" };

  const admin = createAdminClient();
  const { data: targetRow } = await admin
    .from("school_staff")
    .select("staff_role")
    .eq("user_id", userId)
    .eq("school_id", school.id)
    .single();
  if (!targetRow) return { error: "Not a staff member of your school" };

  if ((targetRow as { staff_role: SchoolStaffRole }).staff_role === "owner") {
    const { count } = await admin
      .from("school_staff")
      .select("user_id", { count: "exact", head: true })
      .eq("school_id", school.id)
      .eq("staff_role", "owner");
    if ((count ?? 0) <= 1) return { error: "A school must have at least one School Admin" };
  }

  const { error } = await admin.from("school_staff").delete().eq("user_id", userId).eq("school_id", school.id);
  if (error) return { error: error.message };
  // Removing staff does not demote the user's role column back to "student"
  // — matches removeChild(hard=false)'s soft-unlink semantics (the account
  // persists, just loses this specific access) and avoids locking them out
  // of a different school they might join next via another invite.
  revalidatePath("/educator/staff");
  return { error: null };
}

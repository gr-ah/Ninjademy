"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Subject } from "@ninjademy/types";
import {
  verifyChildOwnership,
  setChildPaused,
  setChildLeaderboardOptOut,
  setChildHintsDisabled,
  getChildren,
} from "@/lib/queries/users";
import { resetSubjectLevel } from "@/lib/queries/subject-levels";
import { hashPasscode, verifyPasscode } from "@/lib/passcode";
import { DELEGATE_COOKIE, DELEGATE_COOKIE_OPTIONS } from "@/lib/delegate";
import { needsMfaStepUp } from "@/lib/mfa";
import { createChildAccountCore } from "@/lib/child-account";

const MFA_STEP_UP_ERROR = "Please verify your authenticator app code, then try again.";

// Defense-in-depth: middleware already forces a step-up challenge before a
// parent with MFA enrolled can reach any page, so this should be unreachable
// in normal use. Unlike the middleware gate (which fails open on error to
// avoid blocking navigation site-wide over a transient hiccup), this fails
// closed — these are the actual destructive/sensitive mutations, called
// far less often than every page load, so rejecting on an unexpected error
// is the safer default.
async function blockedByMfaStepUp(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  try {
    return await needsMfaStepUp(supabase);
  } catch {
    return true;
  }
}

export async function upgradeToParent() {
  const profile = await getProfile();
  // Children (parent_id set) and existing parents cannot self-promote
  if (!profile || profile.parent_id !== null || profile.role === "parent") return;
  const supabase = await createClient();
  await supabase
    .from("users")
    .update({ role: "parent" })
    .eq("id", profile.id);
  revalidatePath("/parent/dashboard");
}

export async function createChildAccount(
  name: string,
  username: string,
  password: string,
  birthMonth?: number,
  birthYear?: number,
  consentToken?: string,
  recoveryEmail?: string,
  startingLevels?: Partial<Record<Subject, number>>
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };

  const result = await createChildAccountCore({
    parentId: profile.id,
    parentRole: profile.role,
    name,
    username,
    password,
    birthMonth,
    birthYear,
    consentToken,
    recoveryEmail,
    startingLevels,
  });

  if (!result.error) revalidatePath("/parent/dashboard");
  return result;
}

export async function pauseChild(childId: string, paused: boolean) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { error } = await setChildPaused(supabase, childId, user.id, paused);
  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function updateChildLeaderboardOptOut(childId: string, optOut: boolean) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { error } = await setChildLeaderboardOptOut(supabase, childId, user.id, optOut);
  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function updateChildHintsDisabled(childId: string, disabled: boolean) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { error } = await setChildHintsDisabled(supabase, childId, user.id, disabled);
  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function resetSubjectProgress(childId: string, subject: Subject) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();

  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) return;

  // Close any open sessions for this subject — prevents the child from
  // resuming a stale session and undoing the reset via level-up
  const admin = createAdminClient();
  await admin
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", childId)
    .eq("subject", subject)
    .is("ended_at", null);

  const { error } = await resetSubjectLevel(childId, subject);
  if (error) throw new Error(error.message);

  revalidatePath("/parent/dashboard");
}

export async function resetSessionHistory(childId: string) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();

  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) return;

  // RLS scopes game_sessions to the child; parent must use service role.
  // session_questions rows cascade on delete.
  const admin = createAdminClient();
  const { error } = await admin
    .from("game_sessions")
    .delete()
    .eq("user_id", childId);
  if (error) throw new Error(error.message);

  revalidatePath("/parent/dashboard");
}

export async function updateChildName(
  childId: string,
  name: string
): Promise<{ error: string | null }> {
  const user = await getUser();
  if (!user) return { error: "Unauthorized" };
  const supabase = await createClient();
  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) return { error: "Not your child" };
  const { error } = await supabase.from("users").update({ name }).eq("id", childId);
  if (error) return { error: error.message };
  revalidatePath("/parent/dashboard");
  revalidatePath(`/parent/children/${childId}`);
  return { error: null };
}

export async function updateChildPassword(
  childId: string,
  password: string
): Promise<{ error: string | null }> {
  const user = await getUser();
  if (!user) return { error: "Unauthorized" };
  const supabase = await createClient();
  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) return { error: "Not your child" };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(childId, { password });
  if (error) return { error: error.message };
  return { error: null };
}

export async function removeChild(
  childId: string,
  hard: boolean
): Promise<{ error: string | null }> {
  const user = await getUser();
  if (!user) return { error: "Unauthorized" };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) return { error: "Not your child" };
  const admin = createAdminClient();
  if (hard) {
    const { error } = await admin.auth.admin.deleteUser(childId);
    if (error) return { error: error.message };
  } else {
    // Use admin client: RLS WITH CHECK (parent_id = auth.uid()) rejects setting
    // parent_id to null because the new row no longer satisfies the predicate.
    const { error } = await admin
      .from("users")
      .update({ parent_id: null })
      .eq("id", childId)
      .eq("parent_id", user.id);
    if (error) return { error: error.message };
  }
  revalidatePath("/parent/dashboard");
  return { error: null };
}

export async function updateParentName(
  name: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const supabase = await createClient();
  const { error } = await supabase.from("users").update({ name }).eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/parent/dashboard");
  revalidatePath("/parent/settings");
  return { error: null };
}

export async function updateParentEmail(
  email: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const { error } = await supabase.auth.updateUser({ email });
  if (error) return { error: error.message };
  return { error: null };
}

// Gates the daily parent-reminder email (get_daily_parent_reminder_targets).
export async function updateReminderOptIn(
  enabled: boolean
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ daily_reminder_opt_in: enabled })
    .eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/parent/settings");
  return { error: null };
}

// Gates the Sunday weekly-report email (get_weekly_report_data).
export async function updateWeeklyReportOptIn(
  enabled: boolean
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ weekly_report_opt_in: enabled })
    .eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/parent/settings");
  return { error: null };
}

// ── Passcode ──────────────────────────────────────────────────────────────────

export async function setParentPasscode(
  pin: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  if (!/^\d{4}$/.test(pin)) return { error: "Passcode must be 4 digits" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("users")
    .update({ passcode_hash: hashPasscode(pin) })
    .eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/parent/settings");
  return { error: null };
}

export async function clearParentPasscode(): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("users")
    .update({ passcode_hash: null })
    .eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/parent/settings");
  return { error: null };
}

export async function checkParentPasscode(
  pin: string
): Promise<{ ok: boolean; error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { ok: false, error: "Unauthorized" };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("users")
    .select("passcode_hash")
    .eq("id", profile.id)
    .single() as { data: { passcode_hash: string | null } | null; error: unknown };
  if (error || !data) return { ok: false, error: "Could not verify passcode" };
  if (!data.passcode_hash) return { ok: true, error: null }; // no passcode set = open
  const ok = verifyPasscode(pin, data.passcode_hash);
  return { ok, error: ok ? null : "Incorrect passcode" };
}

// ── Delegate (switch to child) ────────────────────────────────────────────────

export async function switchToChild(childId: string, subject?: Subject): Promise<void> {
  const user = await getUser();
  if (!user) redirect("/");
  const supabase = await createClient();
  // Verify ownership before setting cookie
  const { data } = await supabase
    .from("users")
    .select("id")
    .eq("id", childId)
    .eq("parent_id", user.id)
    .single();
  if (!data) redirect("/parent/dashboard");
  const jar = await cookies();
  jar.set(DELEGATE_COOKIE, childId, DELEGATE_COOKIE_OPTIONS);
  // Land on the same subject-detail screen a kid gets from their own dashboard tile.
  redirect(subject ? `/subject/${subject}` : "/dashboard");
}

// ── Delete own account ──────────────────────────────────────────────────────

// No redirect() here — the caller's own session is gone once this succeeds.
// The client signs out and navigates after receiving a successful response.
export async function deleteParentAccount(): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "parent") return { error: "Unauthorized" };
  const supabase = await createClient();
  if (await blockedByMfaStepUp(supabase)) return { error: MFA_STEP_UP_ERROR };
  const children = await getChildren(supabase, profile.id);
  if (children.length > 0) {
    return { error: `Remove all children before deleting your account (${children.length} remaining).` };
  }
  const admin = createAdminClient();
  // Cascades to subject_levels, game_sessions (-> session_questions), push_tokens,
  // and any parental_consent rows tied to this parent — same mechanism
  // removeChild(id, true) already relies on for hard-deleting a child.
  const { error } = await admin.auth.admin.deleteUser(profile.id);
  if (error) return { error: error.message };
  return { error: null };
}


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
  getEntitlement,
} from "@/lib/queries/users";
import { resetSubjectLevel, upsertSubjectLevel } from "@/lib/queries/subject-levels";
import { hashPasscode, verifyPasscode } from "@/lib/passcode";
import { DELEGATE_COOKIE, DELEGATE_COOKIE_OPTIONS } from "@/lib/delegate";
import { parseBirthInput } from "@/lib/age";
import { isValidUsername, normalizeUsername, usernameToEmail } from "@/lib/username";
import { needsMfaStepUp } from "@/lib/mfa";
import { isBillingEnabled, hasProAccess } from "@/lib/entitlements";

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
  if (profile.role !== "parent") return { error: "Not a parent account" };

  if (!isValidUsername(username)) {
    return { error: "Usernames are 3–20 letters, numbers, or underscores." };
  }
  const normalizedUsername = normalizeUsername(username);

  // Birth month/year is optional but, when supplied, must be valid — the parent
  // attests the child's age here (children skip the self-signup age gate).
  const birth = parseBirthInput(birthMonth, birthYear);
  if ((birthMonth !== undefined || birthYear !== undefined) && !birth) {
    return { error: "Enter a valid birth month and year" };
  }

  const admin = createAdminClient();

  // Starting belts are a Pro perk — re-verify server-side rather than
  // trusting the client's hasPro-gated form, since a stale/forged request
  // could otherwise smuggle this past a free parent.
  if (startingLevels && Object.keys(startingLevels).length > 0) {
    const entitlement = isBillingEnabled() ? await getEntitlement(admin, profile.id) : null;
    if (!entitlement || !hasProAccess(entitlement)) startingLevels = undefined;
  }

  // Children have no email of their own — the auth email is a synthetic address
  // derived from the username, unless the parent supplies a recovery email.
  const authEmail =
    recoveryEmail && recoveryEmail.includes("@")
      ? recoveryEmail.trim().toLowerCase()
      : usernameToEmail(normalizedUsername);

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (authError || !authData.user) {
    return { error: authError?.message ?? "Failed to create account" };
  }

  // The handle_new_user trigger fires and creates the public.users row without
  // name/parent_id/username. Set them via service role — this UPDATE (unlike the
  // error-swallowing trigger) surfaces a duplicate username as a 23505.
  const { data: updated, error: updateError } = await admin
    .from("users")
    .update({
      name,
      username: normalizedUsername,
      parent_id: profile.id,
      role: "student",
      ...(birth ? { birth_month: birth.birthMonth, birth_year: birth.birthYear } : {}),
    })
    .eq("id", authData.user.id)
    .select("id");

  if (updateError || !updated?.length) {
    // Clean up auth user if profile update fails
    const { error: deleteError } = await admin.auth.admin.deleteUser(authData.user.id);
    if (deleteError) {
      console.error("Failed to clean up dangling auth user", authData.user.id, deleteError.message);
    }
    if ((updateError as { code?: string } | null)?.code === "23505") {
      return { error: "That username is taken — try another." };
    }
    return { error: "Failed to link child account" };
  }

  if (startingLevels) {
    for (const [subject, level] of Object.entries(startingLevels) as [Subject, number][]) {
      if (level <= 1) continue; // White Belt Level 1 already matches the trigger's default
      const { error } = await upsertSubjectLevel(authData.user.id, subject, level, 0);
      // Best-effort: never block/roll back account creation over a belt-seed
      // failure — same posture as the equivalent educator flow.
      if (error) console.error(`Failed to seed starting belt for ${subject}`, error);
    }
  }

  // When this child completes a parental-consent request, close it out and link
  // the consent record to the new child account.
  if (consentToken) {
    await admin
      .from("pending_child_signup")
      .update({ status: "completed", child_id: authData.user.id })
      .eq("token", consentToken);
    await admin
      .from("parental_consent")
      .update({ child_id: authData.user.id })
      .eq("parent_id", profile.id)
      .is("child_id", null);
  }

  revalidatePath("/parent/dashboard");
  return { error: null };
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


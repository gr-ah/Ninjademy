import { createAdminClient } from "@/lib/supabase-admin";
import { getEntitlement } from "@/lib/queries/users";
import { upsertSubjectLevel } from "@/lib/queries/subject-levels";
import { parseBirthInput } from "@/lib/age";
import { isValidUsername, normalizeUsername, usernameToEmail } from "@/lib/username";
import { isBillingEnabled, hasProAccess } from "@/lib/entitlements";
import { TOTAL_LEVELS } from "@/lib/belts";
import { SUBJECTS } from "@/lib/subject-config";
import type { Subject } from "@ninjademy/types";

export interface CreateChildAccountParams {
  parentId: string;
  parentRole: string;
  name: string;
  username: string;
  password: string;
  birthMonth?: number | undefined;
  birthYear?: number | undefined;
  consentToken?: string | undefined;
  recoveryEmail?: string | undefined;
  startingLevels?: Partial<Record<Subject, number>> | undefined;
}

// Shared by the web server action (apps/web/app/(app)/parent/actions.ts,
// cookie-authed via getProfile()) and the mobile API route
// (apps/web/app/api/parent/children/route.ts, Bearer-authed via authRequest).
// Deliberately lives outside any "use server" file: every exported async
// function in a "use server" module becomes a directly client-callable
// Server Action with client-controlled arguments, and parentId/parentRole
// here must only ever come from a server-verified session — never a
// client-supplied value.
export async function createChildAccountCore({
  parentId,
  parentRole,
  name,
  username,
  password,
  birthMonth,
  birthYear,
  consentToken,
  recoveryEmail,
  startingLevels,
}: CreateChildAccountParams): Promise<{ error: string | null }> {
  if (parentRole !== "parent") return { error: "Not a parent account" };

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
  // trusting the caller's hasPro-gated form, since a stale/forged request
  // could otherwise smuggle this past a free parent.
  if (startingLevels && Object.keys(startingLevels).length > 0) {
    const entitlement = isBillingEnabled() ? await getEntitlement(admin, parentId) : null;
    if (!entitlement || !hasProAccess(entitlement)) startingLevels = undefined;
  }

  // The request body is only typed at the TS level — reachable from a plain
  // POST now (apps/web/app/api/parent/children/route.ts), not just the
  // form-driven server action, so sanitize rather than trust it: drop any
  // key that isn't a real Subject and clamp levels into the valid range.
  if (startingLevels) {
    const sanitized: Partial<Record<Subject, number>> = {};
    for (const [subject, level] of Object.entries(startingLevels)) {
      if (!SUBJECTS.includes(subject as Subject) || typeof level !== "number" || Number.isNaN(level)) continue;
      sanitized[subject as Subject] = Math.min(TOTAL_LEVELS, Math.max(1, Math.trunc(level)));
    }
    startingLevels = sanitized;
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
      parent_id: parentId,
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
      .eq("parent_id", parentId)
      .is("child_id", null);
  }

  return { error: null };
}

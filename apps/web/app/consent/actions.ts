"use server";

import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile } from "@/lib/auth";
import { upgradeToParent } from "@/app/(app)/parent/actions";
import { parseBirthInput, isMinor } from "@/lib/age";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// An age-gated under-13 self-signup asks a parent to approve via email. We record
// a pending request and remove the child's own account — no child account exists
// until a parent consents. Always returns ok (don't reveal whether parent_email
// already has an account).
export async function createPendingChildSignup(input: {
  childName: string;
  month: unknown;
  year: unknown;
  parentEmail: string;
}): Promise<{ ok: boolean; error?: string }> {
  const profile = await getProfile();
  if (!profile) return { ok: false, error: "Not signed in" };
  // Only a gated self-signup child reaches this path.
  if (profile.role !== "student" || profile.parent_id !== null) {
    return { ok: false, error: "Not available for this account" };
  }

  const childName = input.childName.trim();
  const parentEmail = input.parentEmail.trim().toLowerCase();
  const birth = parseBirthInput(input.month, input.year);
  if (!childName) return { ok: false, error: "Enter your first name" };
  if (!EMAIL_RE.test(parentEmail)) return { ok: false, error: "Enter a valid parent email" };
  if (!birth) return { ok: false, error: "Invalid birth date" };
  // Re-check server-side: this flow is only for minors.
  if (!isMinor(birth.birthMonth, birth.birthYear)) {
    return { ok: false, error: "Not available for this account" };
  }

  const admin = createAdminClient();
  const token = crypto.randomUUID();

  const { error: insertError } = await admin.from("pending_child_signup").insert({
    token,
    child_name: childName,
    birth_month: birth.birthMonth,
    birth_year: birth.birthYear,
    parent_email: parentEmail,
  });
  if (insertError) return { ok: false, error: "Could not send the request. Please try again." };

  // Best-effort email; the request is already recorded, so don't fail on send.
  await admin.functions.invoke("send-consent-email", {
    body: { token, childName, parentEmail },
  });

  // Remove the child's own account — they cannot hold one without parental consent.
  await admin.auth.admin.deleteUser(profile.id);

  return { ok: true };
}

// Unauthenticated variant: the child never created an account (new Student-tab flow).
// Records the consent request and emails the parent — no account to delete.
export async function createPendingChildSignupUnauth(input: {
  childName: string;
  month: unknown;
  year: unknown;
  parentEmail: string;
}): Promise<{ ok: boolean; error?: string }> {
  const childName = input.childName.trim();
  const parentEmail = input.parentEmail.trim().toLowerCase();
  const birth = parseBirthInput(input.month, input.year);
  if (!childName) return { ok: false, error: "Enter your first name" };
  if (!EMAIL_RE.test(parentEmail)) return { ok: false, error: "Enter a valid parent email" };
  if (!birth) return { ok: false, error: "Invalid birth date" };
  if (!isMinor(birth.birthMonth, birth.birthYear)) {
    return { ok: false, error: "Not available for this account" };
  }

  const admin = createAdminClient();
  const token = crypto.randomUUID();

  const { error: insertError } = await admin.from("pending_child_signup").insert({
    token,
    child_name: childName,
    birth_month: birth.birthMonth,
    birth_year: birth.birthYear,
    parent_email: parentEmail,
  });
  if (insertError) return { ok: false, error: "Could not send the request. Please try again." };

  await admin.functions.invoke("send-consent-email", {
    body: { token, childName, parentEmail },
  });

  return { ok: true };
}

// A parent who owns parent_email approves the request: promote to parent, record
// consent, and mark the request approved. Idempotent.
export async function approveConsent(
  token: string
): Promise<{ ok: boolean; childName?: string; error?: string }> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in" };

  const admin = createAdminClient();
  type PendingRow = {
    id: string;
    child_name: string;
    parent_email: string;
    status: string;
    expires_at: string;
  };
  const { data } = await admin
    .from("pending_child_signup")
    .select("id, child_name, parent_email, status, expires_at")
    .eq("token", token)
    .single();
  const pending = data as PendingRow | null;

  if (!pending) return { ok: false, error: "This request is invalid." };
  if (pending.status === "approved" || pending.status === "completed") {
    return { ok: true, childName: pending.child_name };
  }
  if (pending.status !== "pending" || new Date(pending.expires_at) < new Date()) {
    return { ok: false, error: "This request has expired." };
  }
  // Email-ownership is the verifiable parental consent: the approver must be
  // signed in as the address we contacted.
  if ((user.email ?? "").toLowerCase() !== pending.parent_email) {
    return { ok: false, error: "Please sign in with the email we contacted to approve." };
  }

  await upgradeToParent();

  await admin.from("parental_consent").insert({
    parent_id: user.id,
    child_name: pending.child_name,
    parent_email: pending.parent_email,
  });
  await admin.from("pending_child_signup").update({ status: "approved" }).eq("id", pending.id);

  return { ok: true, childName: pending.child_name };
}

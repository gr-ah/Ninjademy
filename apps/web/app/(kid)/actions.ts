"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { verifyPasscode } from "@/lib/passcode";
import { DELEGATE_COOKIE } from "@/lib/delegate";
import { isMinor } from "@/lib/age";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

// Called when a child (or parent in delegate mode) wants to return to the
// parent dashboard. Requires the parent's passcode if one is set.
export async function exitChildView(
  pin: string
): Promise<{ ok: boolean; error: string | null }> {
  const jar = await cookies();
  const delegateChildId = jar.get(DELEGATE_COOKIE)?.value;

  // Resolve who the parent is.
  let parentId: string;
  if (delegateChildId) {
    // Delegate mode: current session IS the parent, just verify they own the child.
    const user = await getUser();
    if (!user) return { ok: false, error: "Unauthorized" };
    parentId = user.id;
  } else {
    // Real child session: look up parent via parent_id on the child's profile.
    const user = await getUser();
    if (!user) return { ok: false, error: "Unauthorized" };
    const supabase = await createClient();
    const { data } = await supabase
      .from("users")
      .select("parent_id")
      .eq("id", user.id)
      .single();
    if (!data?.parent_id) return { ok: false, error: "No parent linked" };
    parentId = data.parent_id as string;
  }

  // Fetch parent's passcode hash via service role (bypasses RLS — own-row policy
  // would block the child from reading the parent's row).
  const admin = createAdminClient();
  const { data: parent } = await admin
    .from("users")
    .select("passcode_hash")
    .eq("id", parentId)
    .single() as { data: { passcode_hash: string | null } | null };

  if (!parent) return { ok: false, error: "Parent not found" };

  if (parent.passcode_hash) {
    const ok = verifyPasscode(pin, parent.passcode_hash);
    if (!ok) return { ok: false, error: "Incorrect passcode" };
  }

  // Clear delegate cookie if in delegate mode.
  if (delegateChildId) {
    jar.delete(DELEGATE_COOKIE);
  }

  return { ok: true, error: null };
}

// Gates the "haven't played today" dashboard banner and the mobile
// streak-reminder push (get_streak_reminder_targets). Delegate-aware: a parent
// previewing a child's dashboard dismisses the *child's* reminder, not their own.
export async function updateStudentReminderOptIn(
  enabled: boolean
): Promise<{ error: string | null }> {
  const user = await getUser();
  if (!user) return { error: "Unauthorized" };

  const jar = await cookies();
  const delegateChildId = jar.get(DELEGATE_COOKIE)?.value;
  const targetId = delegateChildId ?? user.id;

  // Delegate mode writes to the child's row via the admin client — RLS's
  // own-row policy would otherwise block the parent from updating it directly.
  const client = delegateChildId ? createAdminClient() : await createClient();
  const { error } = await client
    .from("users")
    .update({ daily_reminder_opt_in: enabled })
    .eq("id", targetId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard");
  return { error: null };
}

// Not delegate-aware — only operates on the real authenticated user, never a
// delegate-cookie child. Self-deletion in a parent's preview session is out
// of scope; a linked account is removed via the parent's removeChild flow.
export async function deleteStudentAccount(): Promise<{ error: string | null }> {
  const user = await getUser();
  if (!user) return { error: "Unauthorized" };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("users")
    .select("role, parent_id, birth_month, birth_year")
    .eq("id", user.id)
    .single() as {
      data: { role: string; parent_id: string | null; birth_month: number | null; birth_year: number | null } | null;
    };
  if (!profile || profile.role !== "student") return { error: "Unauthorized" };
  if (profile.parent_id !== null) {
    return { error: "Your account is linked to a parent. Ask them to remove the link first." };
  }
  if (!profile.birth_month || !profile.birth_year || isMinor(profile.birth_month, profile.birth_year)) {
    return { error: "You must be 13 or older to delete your own account." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: error.message };
  return { error: null };
}

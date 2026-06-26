"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPasscode } from "@/lib/passcode";
import { DELEGATE_COOKIE } from "@/lib/delegate";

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

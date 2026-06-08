"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUser, getProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { Subject } from "@kol/types";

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
  email: string,
  password: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  if (profile.role !== "parent") return { error: "Not a parent account" };

  const admin = createAdminClient();

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError || !authData.user) {
    return { error: authError?.message ?? "Failed to create account" };
  }

  // The handle_new_user trigger fires and creates the public.users row,
  // but without a name or parent_id. Update both via service role.
  const { data: updated, error: updateError } = await admin
    .from("users")
    .update({ name, parent_id: profile.id, role: "student" })
    .eq("id", authData.user.id)
    .select("id");

  if (updateError || !updated?.length) {
    // Clean up auth user if profile update fails
    const { error: deleteError } = await admin.auth.admin.deleteUser(authData.user.id);
    if (deleteError) {
      console.error("Failed to clean up dangling auth user", authData.user.id, deleteError.message);
    }
    return { error: "Failed to link child account" };
  }

  revalidatePath("/parent/dashboard");
  return { error: null };
}

export async function pauseChild(childId: string, paused: boolean) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("users")
    .update({ paused })
    .eq("id", childId)
    .eq("parent_id", user.id);
  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function resetSubjectProgress(childId: string, subject: Subject) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();

  // Verify ownership before resetting
  const { data: child } = await supabase
    .from("users")
    .select("id")
    .eq("id", childId)
    .eq("parent_id", user.id)
    .single();

  if (!child) return;

  // Close any open sessions for this subject — prevents the child from
  // resuming a stale session and undoing the reset via level-up
  const admin = createAdminClient();
  await admin
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", childId)
    .eq("subject", subject)
    .is("ended_at", null);

  const { error } = await supabase
    .from("subject_levels")
    .update({ level: 1, xp: 0, consecutive_correct: 0 })
    .eq("user_id", childId)
    .eq("subject", subject);

  if (error) throw new Error(error.message);

  revalidatePath("/parent/dashboard");
}

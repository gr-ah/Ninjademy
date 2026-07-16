"use server";

import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { getProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function setUserPaused(
  userId: string,
  paused: boolean
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ paused }).eq("id", userId);
  if (error) return { error: error.message };
  revalidatePath("/admin");
  return { error: null };
}

const ASSIGNABLE_ROLES = ["student", "parent", "admin", "educator"] as const;

export async function setUserRole(
  userId: string,
  role: string
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  if (userId === profile.id) return { error: "You can't change your own role from here." };
  if (!(ASSIGNABLE_ROLES as readonly string[]).includes(role)) return { error: "Invalid role" };
  const admin = createAdminClient();
  const { error } = await admin.from("users").update({ role }).eq("id", userId);
  if (error) return { error: error.message };
  revalidatePath("/admin");
  return { error: null };
}

export async function deleteUser(userId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  if (userId === profile.id) return { error: "You can't delete your own account from here." };

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("users")
    .select("role")
    .eq("id", userId)
    .single();

  // Admin-initiated deletes cascade a parent's children — unlike the
  // self-service parent flows (removeChild/deleteParentAccount), which only
  // orphan children via the FK's `on delete set null`.
  if ((target as { role: string } | null)?.role === "parent") {
    const { data: children } = await admin.from("users").select("id").eq("parent_id", userId);
    for (const child of (children ?? []) as { id: string }[]) {
      const { error } = await admin.auth.admin.deleteUser(child.id);
      if (error) return { error: `Failed to delete child ${child.id}: ${error.message}` };
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message };
  revalidatePath("/admin");
  return { error: null };
}

export async function updateAdminEmail(email: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ email });
  if (error) return { error: error.message };
  return { error: null };
}

export async function updateAdminPassword(password: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { error: null };
}

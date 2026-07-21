"use server";

import { createAdminClient } from "@/lib/supabase-admin";
import { getProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function setSchoolDisabled(schoolId: string, disabled: boolean): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("schools")
    .update({ disabled_at: disabled ? new Date().toISOString() : null })
    .eq("id", schoolId);
  if (error) return { error: error.message };
  revalidatePath("/admin/schools");
  return { error: null };
}

export async function setSchoolApproved(schoolId: string, approved: boolean): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("schools")
    .update({ approved_at: approved ? new Date().toISOString() : null })
    .eq("id", schoolId);
  if (error) return { error: error.message };
  revalidatePath("/admin/schools");
  return { error: null };
}

// Cascades (ON DELETE CASCADE) remove school_staff/classes/class_students
// rows, but not the underlying staff/student accounts — they just become
// unlinked from this school.
export async function deleteSchool(schoolId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin.from("schools").delete().eq("id", schoolId);
  if (error) return { error: error.message };
  revalidatePath("/admin/schools");
  return { error: null };
}

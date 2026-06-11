import type { SupabaseClient } from "@supabase/supabase-js";

export async function getChildren(
  supabase: SupabaseClient,
  parentId: string
) {
  const { data } = await supabase
    .from("users")
    .select("id, email, name, paused, created_at")
    .eq("parent_id", parentId)
    .order("created_at", { ascending: true });
  return data ?? [];
}

export async function verifyChildOwnership(
  supabase: SupabaseClient,
  childId: string,
  parentId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("users")
    .select("id")
    .eq("id", childId)
    .eq("parent_id", parentId)
    .single();
  return !!data;
}

export async function setChildPaused(
  supabase: SupabaseClient,
  childId: string,
  parentId: string,
  paused: boolean
) {
  const { error } = await supabase
    .from("users")
    .update({ paused })
    .eq("id", childId)
    .eq("parent_id", parentId);
  return { error };
}

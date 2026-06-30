import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase";
import { createAdminClient } from "./supabase-admin";
import { getUser } from "./auth";
import { DELEGATE_COOKIE } from "./delegate";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

/**
 * When a parent is in delegate mode (kid UI shows a child's data), returns that
 * child's id — but only after verifying the caller actually owns the child, so a
 * tampered cookie can't impersonate someone else's child. Returns null otherwise.
 */
export async function resolveDelegateChild(parentUserId: string): Promise<string | null> {
  const jar = await cookies();
  const childId = jar.get(DELEGATE_COOKIE)?.value;
  if (!childId) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("users")
    .select("id")
    .eq("id", childId)
    .eq("parent_id", parentUserId)
    .single();
  return data ? childId : null;
}

/**
 * Effective gameplay identity for server components. In delegate mode, gameplay
 * must read/write the child's rows — RLS scopes the user client to the parent and
 * only permits reading a child's progress, so delegate gameplay uses the admin
 * client (ownership already verified). Normal sessions keep the RLS-scoped client.
 */
export async function resolveGameplayUser(): Promise<{ userId: string; supabase: DBClient } | null> {
  const user = await getUser();
  if (!user) return null;
  const childId = await resolveDelegateChild(user.id);
  if (childId) return { userId: childId, supabase: createAdminClient() };
  return { userId: user.id, supabase: await createClient() };
}

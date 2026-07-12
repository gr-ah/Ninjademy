import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminUserRow, EntitlementStatus } from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type UserRow = {
  id: string;
  email: string | null;
  name: string | null;
  username: string | null;
  role: string;
  paused: boolean | null;
  parent_id: string | null;
  created_at: string;
  entitlement_status: EntitlementStatus | null;
  current_period_ends_at: string | null;
};

// No admin RLS policy exists on `users` — callers must pass the service-role
// client (createAdminClient()), same convention as every other privileged
// read in this codebase.
export async function getAllUsers(admin: DBClient): Promise<AdminUserRow[]> {
  const { data } = (await admin
    .from("users")
    .select(
      "id, email, name, username, role, paused, parent_id, created_at, entitlement_status, current_period_ends_at"
    )
    .order("created_at", { ascending: false })) as { data: UserRow[] | null };

  return (data ?? []).map((u) => ({
    id: u.id,
    email: u.email ?? "",
    name: u.name,
    username: u.username,
    role: u.role as AdminUserRow["role"],
    paused: u.paused ?? false,
    parentId: u.parent_id,
    createdAt: u.created_at,
    entitlementStatus: u.entitlement_status ?? "free",
    currentPeriodEndsAt: u.current_period_ends_at,
  }));
}

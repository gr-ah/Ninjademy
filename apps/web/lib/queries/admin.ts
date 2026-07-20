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
  paddle_customer_id: string | null;
};

type SubjectLevelRow = { user_id: string; level: number };

// Highest subject_levels.level per student — a single "how far along are
// they" figure for the admin Children table's Progress column.
async function getTopLevels(admin: DBClient, studentIds: string[]): Promise<Map<string, number>> {
  if (!studentIds.length) return new Map();
  const { data } = (await admin
    .from("subject_levels")
    .select("user_id, level")
    .in("user_id", studentIds)) as { data: SubjectLevelRow[] | null };

  const top = new Map<string, number>();
  for (const row of data ?? []) {
    if (row.level > (top.get(row.user_id) ?? 0)) top.set(row.user_id, row.level);
  }
  return top;
}

// No admin RLS policy exists on `users` — callers must pass the service-role
// client (createAdminClient()), same convention as every other privileged
// read in this codebase.
export async function getAllUsers(admin: DBClient): Promise<AdminUserRow[]> {
  const { data } = (await admin
    .from("users")
    .select(
      "id, email, name, username, role, paused, parent_id, created_at, entitlement_status, current_period_ends_at, paddle_customer_id"
    )
    .order("created_at", { ascending: false })) as { data: UserRow[] | null };

  const rows = data ?? [];
  const studentIds = rows.filter((u) => u.role === "student").map((u) => u.id);
  const topLevels = await getTopLevels(admin, studentIds);

  return rows.map((u) => ({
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
    paddleCustomerId: u.paddle_customer_id,
    // Defaults to level 1 (White Belt) for a student with no subject_levels
    // row yet — same "no row = level 1" convention as getSubjectLevel().
    topLevel: u.role === "student" ? (topLevels.get(u.id) ?? 1) : null,
  }));
}

// Users tab shows parent/child family accounts only — school staff and
// school-rostered students live under the Schools tab instead. Educators are
// excluded by role; school students have no distinguishing role/column (same
// parent_id: null shape as an orphaned student), so class_students.student_id
// is the only authoritative signal, hence the extra query.
export async function getFamilyUsers(admin: DBClient): Promise<AdminUserRow[]> {
  const users = await getAllUsers(admin);
  const { data: rostered } = (await admin.from("class_students").select("student_id")) as {
    data: { student_id: string }[] | null;
  };
  const rosteredIds = new Set((rostered ?? []).map((r) => r.student_id));
  return users.filter((u) => u.role !== "educator" && !rosteredIds.has(u.id));
}

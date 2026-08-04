import { cache } from "react";
import type { User, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase";
import { createAdminClient } from "./supabase-admin";
import { getStaffSchool, isStudentSchoolDisabled, isStudentSchoolPendingApproval, hasClassMembership } from "./queries/schools";

export type UserProfile = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  paused: boolean;
  parent_id: string | null;
  theme: "light" | "dark";
  birth_month: number | null;
  birth_year: number | null;
  username: string | null;
  daily_reminder_opt_in: boolean;
  weekly_report_opt_in: boolean;
  created_at: string;
  paddle_customer_id: string | null;
  completed_tours: string[];
  // True when a rostered student's school (or an educator's own school) has
  // been disabled by an admin — checked fresh on every getProfile() call
  // (not a stored column), same "recheck every render" posture as `paused`.
  schoolDisabled: boolean;
  // True when a rostered student's school hasn't been approved by a
  // Ninjademy admin yet. Student-only, unlike schoolDisabled — staff keep
  // full access to set up their school (classes, co-staff) while pending.
  schoolPendingApproval: boolean;
  // True when a student was created by a teacher/school admin (rostered via
  // class_students) rather than self-signing up. Such students never
  // collect a birth date and already have role="student" set directly, so
  // they're otherwise indistinguishable from a genuine pre-onboarding
  // self-signup — used to exempt them from needsOnboarding (lib/onboarding.ts).
  isSchoolManagedStudent: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveSchoolDisabled(supabase: SupabaseClient<any, any>, role: string, userId: string): Promise<boolean> {
  if (role === "educator") return !!(await getStaffSchool(supabase, userId))?.disabledAt;
  if (role === "student") return isStudentSchoolDisabled(supabase, userId);
  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveSchoolPendingApproval(supabase: SupabaseClient<any, any>, role: string, userId: string): Promise<boolean> {
  if (role === "student") return isStudentSchoolPendingApproval(supabase, userId);
  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveIsSchoolManagedStudent(supabase: SupabaseClient<any, any>, role: string, userId: string): Promise<boolean> {
  if (role !== "student") return false;
  return hasClassMembership(supabase, userId);
}

const PROFILE_COLUMNS =
  "id, email, name, role, paused, parent_id, theme, birth_month, birth_year, username, daily_reminder_opt_in, weekly_report_opt_in, created_at, paddle_customer_id, completed_tours";

const SUBJECTS = ["math", "reading", "science", "writing", "coding"] as const;

// React.cache() deduplicates calls within a single server render tree,
// so layout + page both calling getUser() results in one network round-trip.
//
// Client creation and the auth call are both inside this try/catch, mirroring
// middleware.ts's identical guard: createClient() throws synchronously on a
// missing/malformed env var, and separately, supabase.auth.getUser() refreshes
// the session when the access token has expired — which happens on the very
// next request after a long-idle tab, including the redirect right after
// sign-out, since the root layout calls this on every route. An
// already-rotated or invalid refresh token throws there too instead of
// returning a normal {error}. Treat either as signed-out rather than crashing
// the whole app to global-error.tsx.
export const getUser = cache(async () => {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  } catch {
    return null;
  }
});

export const getProfile = cache(async (): Promise<UserProfile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("users")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .single();
  // Any error other than "no row" (missing column after a not-yet-applied
  // migration, RLS, etc.) must surface: collapsing it to null makes every authed
  // page redirect to "/", which the middleware bounces back to /dashboard — an
  // infinite redirect loop.
  if (error && error.code !== "PGRST116") {
    throw new Error(`getProfile failed for ${user.id}: ${error.message}`);
  }
  if (data) {
    const row = data as Omit<UserProfile, "schoolDisabled" | "schoolPendingApproval" | "isSchoolManagedStudent">;
    const [schoolDisabled, schoolPendingApproval, isSchoolManagedStudent] = await Promise.all([
      resolveSchoolDisabled(supabase, row.role, row.id),
      resolveSchoolPendingApproval(supabase, row.role, row.id),
      resolveIsSchoolManagedStudent(supabase, row.role, row.id),
    ]);
    return { ...row, schoolDisabled, schoolPendingApproval, isSchoolManagedStudent };
  }
  // Authenticated but no profile row. handle_new_user creates it on signup, but
  // if it's ever missing (deleted account, trigger didn't fire) the user would
  // be trapped in a /dashboard <-> / redirect loop. Provision it as a safety net.
  return provisionProfile(user);
});

async function provisionProfile(user: User): Promise<UserProfile | null> {
  const admin = createAdminClient();
  const metaName: unknown = user.user_metadata?.["name"];
  const name =
    (typeof metaName === "string" && metaName) || user.email?.split("@")[0] || "User";

  await admin
    .from("users")
    .upsert({ id: user.id, email: user.email, name }, { onConflict: "id", ignoreDuplicates: true });
  await admin
    .from("subject_levels")
    .upsert(
      SUBJECTS.map((subject) => ({ user_id: user.id, subject, level: 1, xp: 0 })),
      { onConflict: "user_id,subject", ignoreDuplicates: true }
    );

  const { data } = await admin.from("users").select(PROFILE_COLUMNS).eq("id", user.id).single();
  if (!data) return null;
  const row = data as Omit<UserProfile, "schoolDisabled" | "schoolPendingApproval" | "isSchoolManagedStudent">;
  const [schoolDisabled, schoolPendingApproval, isSchoolManagedStudent] = await Promise.all([
    resolveSchoolDisabled(admin, row.role, row.id),
    resolveSchoolPendingApproval(admin, row.role, row.id),
    resolveIsSchoolManagedStudent(admin, row.role, row.id),
  ]);
  return { ...row, schoolDisabled, schoolPendingApproval, isSchoolManagedStudent };
}

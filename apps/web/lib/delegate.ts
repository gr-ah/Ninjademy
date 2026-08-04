import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import type { UserProfile } from "@/lib/auth";

// "Delegate mode": parent session stays active but the kid UI shows a child's data.
// The cookie value is just the child's UUID — trust is enforced server-side by
// verifying the current user is that child's parent before reading any data.
export const DELEGATE_COOKIE = "ninjademy-delegate";

export const DELEGATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 8, // 8 hours
};

const CHILD_COLUMNS =
  "id, name, role, paused, email, parent_id, theme, birth_month, birth_year, username, daily_reminder_opt_in, created_at";

export interface EffectiveProfile {
  effectiveProfile: UserProfile;
  delegateChildId: string | null;
}

// Shared by every kid-facing page: resolves which profile's data to show.
// A parent with no delegate cookie is redirected to /parent/dashboard; a
// delegate cookie pointing at a child that isn't theirs redirects there too.
// An admin is redirected to /admin — they have no kid-facing use case either.
export async function getEffectiveProfile(profile: UserProfile): Promise<EffectiveProfile> {
  const jar = await cookies();
  const delegateChildId = jar.get(DELEGATE_COOKIE)?.value ?? null;

  if (delegateChildId && profile.role === "parent") {
    const admin = createAdminClient();
    const { data: childRow } = (await admin
      .from("users")
      .select(CHILD_COLUMNS)
      .eq("id", delegateChildId)
      .eq("parent_id", profile.id)
      .single()) as {
      data:
        | (Omit<UserProfile, "paused" | "parent_id" | "schoolDisabled" | "schoolPendingApproval" | "isSchoolManagedStudent"> & {
            paused: boolean | null;
            parent_id: string | null;
          })
        | null;
    };
    if (!childRow) redirect("/parent/dashboard");
    return {
      effectiveProfile: {
        ...childRow,
        paused: childRow.paused ?? false,
        parent_id: childRow.parent_id ?? null,
        // A delegate child is always parent-owned (query above requires
        // parent_id = profile.id); a school-rostered student always has
        // parent_id: null, so it can never reach this branch — safe to
        // hardcode rather than pay for a query that can't apply here.
        schoolDisabled: false,
        schoolPendingApproval: false,
        isSchoolManagedStudent: false,
      },
      delegateChildId,
    };
  }

  if (profile.role === "parent") redirect("/parent/dashboard");
  if (profile.role === "admin") redirect("/admin");
  // Educators have no delegate/"play as a student" mode in this dashboard —
  // don't fold them into the parent branch above, and don't let them fall
  // through to the kid-facing return below.
  if (profile.role === "educator") redirect("/educator");
  return { effectiveProfile: profile, delegateChildId: null };
}

import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { getStaffSchool } from "@/lib/queries/schools";
import { EducatorRoleGateBanner } from "@/components/educator/educator-role-gate-banner";

// Reached only when role === "educator" already (the outer layout shows
// EducatorRoleGateBanner instead of children for anyone else) but the
// account has no active school_staff row — e.g. removed as the last staff
// member of a school. Reuses the same self-serve "create a school" banner
// rather than a distinct empty state, since createSchoolAndUpgrade checks
// actual school_staff membership, not the role column, so it's safe to call
// again here.
export default async function EducatorOnboardingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "educator") redirect("/educator");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (school) redirect("/educator/dashboard");

  return (
    <div className="max-w-2xl">
      <EducatorRoleGateBanner />
    </div>
  );
}

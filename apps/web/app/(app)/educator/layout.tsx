import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { EducatorRoleGateBanner } from "@/components/educator/educator-role-gate-banner";

// Role gate only — the "does this educator have a school yet" check lives in
// the nested (dashboard)/layout.tsx instead of here. Both live under this
// same folder, but onboarding/page.tsx sits outside the (dashboard) route
// group specifically so it isn't wrapped by that inner check: if it were,
// visiting /educator/onboarding with no school would redirect to
// /educator/onboarding, looping forever.
export default async function EducatorLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");

  if (profile.role !== "educator") {
    return (
      <div className="max-w-2xl">
        <EducatorRoleGateBanner />
      </div>
    );
  }

  return <>{children}</>;
}

import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { EducatorNav } from "@/components/educator/educator-nav";
import { getStaffSchool } from "@/lib/queries/schools";

// The outer educator/layout.tsx already confirmed role === "educator" — this
// layer adds the "has a school yet" gate plus the branded header + nav.
// Scoped accent-color override: applied as an inline style on this layout's
// own wrapper div, not on <html> or the shared AppLayout header, so it never
// leaks into /dashboard, /parent/*, or /admin/* in the same browser session.
export default async function EducatorDashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "educator") redirect("/educator");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) redirect("/educator/onboarding");

  const accentStyle = school.accentColor
    ? ({
        "--color-brand-300": school.accentColor,
        "--color-brand-400": school.accentColor,
        "--color-brand-600": school.accentColor,
      } as React.CSSProperties)
    : undefined;

  return (
    <div className="max-w-4xl" style={accentStyle} data-testid="educator-branding-scope">
      <div className="flex items-center gap-3 mb-6">
        {school.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- external Storage URL, not a static asset
          <img
            src={school.logoUrl}
            alt=""
            className="w-9 h-9 rounded-lg object-cover flex-none"
            style={{ border: "1px solid var(--kid-border)" }}
          />
        ) : null}
        <div>
          <p className="text-base font-extrabold text-kid-text">{school.name}</p>
          <p className="text-xs text-kid-text-tertiary">Educator Dashboard</p>
        </div>
      </div>
      <EducatorNav />
      {children}
    </div>
  );
}

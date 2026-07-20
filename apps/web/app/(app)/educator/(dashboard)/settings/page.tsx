import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { getStaffSchool, getStaffRole } from "@/lib/queries/schools";
import { BrandingForm } from "@/components/educator/branding-form";
import { EducatorAccountForm } from "@/components/educator/educator-account-form";
import { STAFF_ROLE_LABELS } from "@/lib/staff-roles";

export default async function EducatorSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) redirect("/educator/onboarding");

  const role = await getStaffRole(supabase, profile.id);
  const isOwner = role === "owner";

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-base font-semibold text-kid-text">Settings</h1>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Account</h2>
        <EducatorAccountForm currentName={profile.name ?? ""} currentEmail={profile.email} />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">School branding</h2>
        {isOwner ? (
          <BrandingForm school={school} />
        ) : (
          <p className="text-sm text-kid-text-tertiary">Only the {STAFF_ROLE_LABELS.owner} can update branding.</p>
        )}
      </section>
    </div>
  );
}

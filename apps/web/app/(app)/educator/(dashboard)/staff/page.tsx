import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { redirect } from "next/navigation";
import { getStaffSchool, getStaffRole, getStaffMembers, getPendingStaffInvites } from "@/lib/queries/schools";
import { StaffList } from "@/components/educator/staff-list";
import { InviteStaffForm } from "@/components/educator/invite-staff-form";

export default async function StaffPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const school = await getStaffSchool(supabase, profile.id);
  if (!school) redirect("/educator/onboarding");

  const role = await getStaffRole(supabase, profile.id);
  const isOwner = role === "owner";

  const admin = createAdminClient();
  const [staff, pendingInvites] = await Promise.all([
    // Admin client, not `supabase`: there's no RLS policy letting a staff
    // member read a co-staff member's row in public.users (063's "staff can
    // read students" policy only covers students), so the nested
    // users(name, email) join in getStaffMembers silently returned null for
    // anyone but the viewer's own row. Access to this data is still gated —
    // by getStaffSchool/getStaffRole above, same as getPendingStaffInvites.
    getStaffMembers(admin, school.id),
    getPendingStaffInvites(admin, school.id),
  ]);

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-base font-semibold text-kid-text">Staff</h1>
      <section style={card}>
        <StaffList staff={staff} pendingInvites={pendingInvites} currentUserId={profile.id} isOwner={isOwner} />
      </section>
      {isOwner && (
        <section style={card}>
          <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Invite a co-teacher</h2>
          <InviteStaffForm />
        </section>
      )}
    </div>
  );
}

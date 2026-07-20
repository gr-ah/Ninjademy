import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getFamilyUsers } from "@/lib/queries/admin";
import { AdminUsersSplitView } from "@/components/admin/admin-users-split-view";

export default async function AdminUsersPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  const admin = createAdminClient();
  const users = await getFamilyUsers(admin);

  return (
    <section
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-4">
        Users ({users.length})
      </h1>
      <AdminUsersSplitView users={users} currentUserId={profile.id} />
    </section>
  );
}

import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAllSchools } from "@/lib/queries/schools";
import { AdminSchoolsView } from "@/components/admin/admin-schools-view";

export default async function AdminSchoolsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  const admin = createAdminClient();
  const schools = await getAllSchools(admin);

  return (
    <section
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-4">
        Schools ({schools.length})
      </h1>
      <AdminSchoolsView schools={schools} />
    </section>
  );
}

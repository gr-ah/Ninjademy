import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getAllUsers } from "@/lib/queries/admin";
import { getAllCertificatesByStudent } from "@/lib/queries/certificates";
import { AdminCertificatesSplitView } from "@/components/admin/admin-certificates-split-view";

export default async function AdminCertificatesPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  const admin = createAdminClient();
  const users = await getAllUsers(admin);
  const students = users.filter((u) => u.role === "student");
  const certificatesByStudent = await getAllCertificatesByStudent(admin, students.map((s) => s.id));

  return (
    <section
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-4">
        Certificates ({students.length} students)
      </h1>
      <AdminCertificatesSplitView
        students={students}
        certificatesByStudent={Object.fromEntries(certificatesByStudent)}
      />
    </section>
  );
}

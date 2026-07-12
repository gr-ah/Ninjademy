import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");
  // No self-serve path to become admin — non-admins shouldn't know this section exists.
  if (profile.role !== "admin") redirect("/dashboard");

  return (
    <div className="max-w-4xl">
      <AdminNav />
      {children}
    </div>
  );
}

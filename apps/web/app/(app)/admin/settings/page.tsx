import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSettingsForm } from "@/components/admin/admin-settings-form";

export default async function AdminSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  return (
    <div
      className="max-w-md flex flex-col gap-6"
      style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20, padding: 24 }}
    >
      <h1 className="text-lg font-bold text-kid-text">Admin account settings</h1>
      <AdminSettingsForm currentEmail={profile.email ?? ""} />
    </div>
  );
}

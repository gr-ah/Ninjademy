import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSettingsForm } from "@/components/admin/admin-settings-form";
import { MfaSetup } from "@/components/parent/mfa-setup";

export default async function AdminSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="max-w-md flex flex-col gap-5">
      <section style={card} className="flex flex-col gap-6">
        <h1 className="text-lg font-bold text-kid-text">Admin account settings</h1>
        <AdminSettingsForm currentEmail={profile.email ?? ""} />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Security</h2>
        <MfaSetup />
      </section>
    </div>
  );
}

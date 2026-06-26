import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { ParentSettingsForm } from "@/components/parent/parent-settings-form";
import { PasscodeSetup } from "@/components/parent/passcode-setup";

export default async function ParentSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (profile.role !== "parent") redirect("/parent/dashboard");

  const admin = createAdminClient();
  const { data } = await admin
    .from("users")
    .select("passcode_hash")
    .eq("id", profile.id)
    .single();

  const hasPasscode = !!data?.passcode_hash;

  return (
    <div
      className="max-w-md flex flex-col gap-6 rounded-xl p-6"
      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <h1 className="text-lg font-semibold">Account settings</h1>
      <ParentSettingsForm currentName={profile.name ?? ""} currentEmail={profile.email ?? ""} />
      <hr style={{ borderColor: "rgba(255,255,255,0.08)" }} />
      <PasscodeSetup hasPasscode={hasPasscode} />
    </div>
  );
}

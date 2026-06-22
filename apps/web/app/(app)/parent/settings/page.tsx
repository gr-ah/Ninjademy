import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ParentSettingsForm } from "@/components/parent/parent-settings-form";

export default async function ParentSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/sign-in");
  if (profile.role !== "parent") redirect("/parent/dashboard");

  return (
    <div className="max-w-md flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Account settings</h1>
      <ParentSettingsForm currentName={profile.name ?? ""} currentEmail={profile.email ?? ""} />
    </div>
  );
}

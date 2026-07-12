import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { RoleGateBanner } from "@/components/parent/role-gate-banner";
import { ParentNav } from "@/components/parent/parent-nav";

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");

  if (profile.role !== "parent") {
    return (
      <div className="max-w-2xl">
        <RoleGateBanner />
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <ParentNav />
      {children}
    </div>
  );
}

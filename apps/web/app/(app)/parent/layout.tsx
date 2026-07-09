import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { RoleGateBanner } from "@/components/parent/role-gate-banner";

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
      <nav
        className="flex gap-6 mb-8 text-sm pb-3"
        style={{ borderBottom: "1px solid var(--kid-border-strong)" }}
      >
        <Link
          href="/parent/dashboard"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Overview
        </Link>
        <Link
          href="/parent/children/new"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Add child
        </Link>
        <Link
          href="/parent/settings"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Settings
        </Link>
      </nav>
      {children}
    </div>
  );
}

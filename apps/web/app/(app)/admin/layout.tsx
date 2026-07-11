import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");
  // No self-serve path to become admin — non-admins shouldn't know this section exists.
  if (profile.role !== "admin") redirect("/dashboard");

  return (
    <div className="max-w-4xl">
      <nav
        className="flex gap-6 mb-8 text-sm pb-3"
        style={{ borderBottom: "1px solid var(--kid-border-strong)" }}
      >
        <Link
          href="/admin"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Users
        </Link>
        <Link
          href="/admin/settings"
          className="text-kid-text-tertiary hover:text-kid-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Settings
        </Link>
      </nav>
      {children}
    </div>
  );
}

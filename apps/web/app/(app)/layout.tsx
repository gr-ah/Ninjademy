import { getUser, getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { signOut } from "./actions";
import { StarField } from "@/components/landing/StarField";
import { ThemeToggle } from "@/components/theme-toggle";
import { needsOnboarding } from "@/lib/onboarding";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  if (!user) redirect("/");
  if (needsOnboarding(await getProfile())) redirect("/onboarding");

  return (
    <div
      className="min-h-screen text-fg"
      style={{ background: "var(--bg)", position: "relative" }}
    >
      <StarField />
      <div style={{ position: "relative", zIndex: 1 }}>
        <header
          className="flex items-center justify-between px-6 py-3"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-brand-400 hover:text-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
          >
            Ninjademy
          </Link>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <span className="text-xs text-fg-faint">{user.email}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="text-xs text-fg-faint hover:text-fg-muted transition-colors"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}

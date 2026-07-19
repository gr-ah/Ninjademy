import { getUser, getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { signOut } from "./actions";
import { StarField } from "@/components/landing/StarField";
import { ThemeToggle } from "@/components/theme-toggle";
import { IdleLogoutGuard } from "@/components/idle-logout-guard";
import { needsOnboarding } from "@/lib/onboarding";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  if (!user) redirect("/");
  const profile = await getProfile();
  if (needsOnboarding(profile)) redirect("/onboarding");
  if (profile?.paused || profile?.schoolDisabled) redirect("/account-disabled");

  return (
    <div
      className="min-h-screen text-kid-text"
      style={{ background: "var(--color-kid-bg)", position: "relative" }}
    >
      <StarField />
      <IdleLogoutGuard />
      <div style={{ position: "relative", zIndex: 1 }}>
        <header
          className="flex items-center justify-between px-6 py-3"
          style={{ borderBottom: "1px solid var(--kid-border-strong)" }}
        >
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-brand-400 hover:text-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
          >
            Ninjademy
          </Link>
          <div className="flex items-center gap-4">
            <ThemeToggle variant="kid" />
            <span className="text-xs text-kid-text-tertiary">{user.email}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="text-xs text-kid-text-tertiary hover:text-kid-text-secondary transition-colors"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="p-8">{children}</main>
      </div>
    </div>
  );
}

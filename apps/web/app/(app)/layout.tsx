import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { signOut } from "./actions";
import { StarField } from "@/components/landing/StarField";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  if (!user) redirect("/sign-in");

  return (
    <div
      className="min-h-screen text-neutral-100"
      style={{ background: "#0f0e1a", position: "relative" }}
    >
      <StarField />
      <div style={{ position: "relative", zIndex: 1 }}>
        <header
          className="flex items-center justify-between px-6 py-3"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}
        >
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-brand-400 hover:text-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
          >
            Ninjademy
          </Link>
          <div className="flex items-center gap-4">
            <span className="text-xs text-neutral-500">{user.email}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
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

import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { signOut } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  if (!user) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="border-b border-neutral-800 px-6 py-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-brand-400">KOL</span>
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
  );
}

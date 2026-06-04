import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  if (!user) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="border-b border-neutral-800 px-6 py-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-brand-400">KOL</span>
        <span className="text-xs text-neutral-500">{user.email}</span>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}

import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { StarField } from "@/components/landing/StarField";
import { signOut } from "@/app/(app)/actions";

export const dynamic = "force-dynamic";

export default async function AccountDisabledPage() {
  const user = await getUser();
  if (!user) redirect("/");

  return (
    <div
      className="min-h-screen text-fg"
      style={{ background: "var(--bg)", position: "relative" }}
    >
      <StarField />
      <main
        className="min-h-screen flex items-center justify-center p-6"
        style={{ position: "relative", zIndex: 1 }}
      >
        <div className="w-full max-w-sm text-center flex flex-col items-center gap-4">
          <h1 className="text-lg font-semibold">Account disabled</h1>
          <p className="text-sm text-fg-muted">
            This account has been disabled. Contact support if you believe this is a mistake.
          </p>
          <form action={signOut}>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Sign out
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

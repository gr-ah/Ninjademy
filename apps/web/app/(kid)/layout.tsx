import { getUser, getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { needsOnboarding } from "@/lib/onboarding";
import { IdleLogoutGuard } from "@/components/idle-logout-guard";

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/");
  if (needsOnboarding(await getProfile())) redirect("/onboarding");

  return (
    <div
      className="min-h-screen bg-kid-bg text-kid-text"
      style={{ fontFamily: "var(--font-kid)" }}
    >
      <IdleLogoutGuard />
      {children}
    </div>
  );
}

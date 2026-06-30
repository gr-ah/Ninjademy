import { getUser, getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { needsOnboarding } from "@/lib/onboarding";

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/");
  if (needsOnboarding(await getProfile())) redirect("/onboarding");

  return (
    <div
      className="min-h-screen bg-kid-bg text-kid-text"
      style={{ fontFamily: "var(--font-kid)" }}
    >
      {children}
    </div>
  );
}

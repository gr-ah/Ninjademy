import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function PlayLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.paused || profile.schoolDisabled || profile.schoolPendingApproval) redirect("/dashboard");
  return <>{children}</>;
}

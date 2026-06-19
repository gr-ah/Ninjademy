import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  return (
    <div
      className="min-h-screen bg-kid-bg text-kid-text"
      style={{ fontFamily: "var(--font-kid)" }}
    >
      {children}
    </div>
  );
}

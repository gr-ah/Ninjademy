import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { needsMfaStepUp } from "@/lib/mfa";
import { StarField } from "@/components/landing/StarField";
import { MfaChallenge } from "@/components/auth/mfa-challenge";

export const dynamic = "force-dynamic";

export default async function MfaVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const supabase = await createClient();
  if (!(await needsMfaStepUp(supabase))) redirect("/dashboard");

  const { next } = await searchParams;
  // Only ever redirect to a same-site relative path, never an absolute URL.
  const safeNext = next && next.startsWith("/") ? next : "/dashboard";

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
        <div className="w-full max-w-sm flex flex-col items-center gap-4">
          <h1 className="text-lg font-semibold">Verify it&apos;s you</h1>
          <p className="text-sm text-fg-muted text-center">
            Enter the code from your authenticator app to continue.
          </p>
          <MfaChallenge next={safeNext} />
        </div>
      </main>
    </div>
  );
}

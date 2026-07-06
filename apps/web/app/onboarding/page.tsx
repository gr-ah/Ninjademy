import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { needsOnboarding } from "@/lib/onboarding";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { StarField } from "@/components/landing/StarField";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  // Already onboarded (or a child / existing parent) — nothing to capture.
  if (!needsOnboarding(profile)) redirect("/dashboard");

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
        <div className="w-full max-w-sm">
          <h1 className="text-lg font-semibold mb-1">Welcome to Ninjademy</h1>
          <p className="text-sm text-fg-muted mb-6">
            Tell us when you were born so we can set things up correctly.
          </p>
          <OnboardingForm />
        </div>
      </main>
    </div>
  );
}

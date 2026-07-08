import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getEntitlement } from "@/lib/queries/users";
import { isBillingEnabled, isProductionDeploy } from "@/lib/entitlements";
import { ParentSettingsForm } from "@/components/parent/parent-settings-form";
import { PasscodeSetup } from "@/components/parent/passcode-setup";
import { ReminderOptInToggle } from "@/components/parent/reminder-opt-in-toggle";
import { BillingSection } from "@/components/parent/billing-section";
import { DeleteAccountSection } from "@/components/parent/delete-account-section";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function ParentSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "parent") redirect("/parent/dashboard");

  const billingEnabled = isBillingEnabled();
  const customerPortalUrl = isProductionDeploy()
    ? undefined
    : process.env["NEXT_PUBLIC_PADDLE_CUSTOMER_PORTAL_URL"];
  const admin = createAdminClient();
  const [{ data }, entitlement] = await Promise.all([
    admin.from("users").select("passcode_hash").eq("id", profile.id).single(),
    billingEnabled ? getEntitlement(admin, profile.id) : Promise.resolve(null),
  ]);

  const hasPasscode = !!data?.passcode_hash;

  return (
    <div
      className="max-w-md flex flex-col gap-6 rounded-xl p-6"
      style={{ background: "var(--overlay)", border: "1px solid var(--border)" }}
    >
      <h1 className="text-lg font-semibold">Account settings</h1>
      <ParentSettingsForm currentName={profile.name ?? ""} currentEmail={profile.email ?? ""} />
      <hr style={{ borderColor: "var(--border)" }} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Appearance</span>
        <ThemeToggle showLabels />
      </div>
      {entitlement && (
        <>
          <hr style={{ borderColor: "var(--border)" }} />
          <BillingSection
            parentId={profile.id}
            entitlementStatus={entitlement.entitlementStatus}
            currentPeriodEndsAt={entitlement.currentPeriodEndsAt}
            customerPortalUrl={customerPortalUrl}
          />
        </>
      )}
      <hr style={{ borderColor: "var(--border)" }} />
      <PasscodeSetup hasPasscode={hasPasscode} />
      <hr style={{ borderColor: "var(--border)" }} />
      <ReminderOptInToggle currentOptIn={profile.daily_reminder_opt_in} />
      <hr style={{ borderColor: "var(--border)" }} />
      <DeleteAccountSection />
      <hr style={{ borderColor: "var(--border)" }} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Legal</span>
        <div className="flex gap-4 text-sm text-fg-muted">
          <a href="/terms" className="underline">Terms</a>
          <a href="/privacy" className="underline">Privacy Policy</a>
          <a href="/refund-policy" className="underline">Refund Policy</a>
        </div>
      </div>
    </div>
  );
}

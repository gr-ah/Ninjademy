import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { getEntitlement } from "@/lib/queries/users";
import { isBillingEnabled } from "@/lib/entitlements";
import { ParentSettingsForm } from "@/components/parent/parent-settings-form";
import { MfaSetup } from "@/components/parent/mfa-setup";
import { PasscodeSetup } from "@/components/parent/passcode-setup";
import { ReminderOptInToggle } from "@/components/parent/reminder-opt-in-toggle";
import { WeeklyReportOptInToggle } from "@/components/parent/weekly-report-opt-in-toggle";
import { SoundSettingsToggle } from "@/components/parent/sound-settings-toggle";
import { BillingSection } from "@/components/parent/billing-section";
import { DeleteAccountSection } from "@/components/parent/delete-account-section";

export default async function ParentSettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "parent") redirect("/parent/dashboard");

  const billingEnabled = isBillingEnabled();
  const customerPortalUrl = process.env["NEXT_PUBLIC_PADDLE_CUSTOMER_PORTAL_URL"];
  const admin = createAdminClient();
  const [{ data }, entitlement] = await Promise.all([
    admin.from("users").select("passcode_hash").eq("id", profile.id).single(),
    billingEnabled ? getEntitlement(admin, profile.id) : Promise.resolve(null),
  ]);

  const hasPasscode = !!data?.passcode_hash;

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="max-w-md flex flex-col gap-5">
      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Account</h2>
        <ParentSettingsForm currentName={profile.name ?? ""} currentEmail={profile.email ?? ""} />
      </section>

      {entitlement && (
        <section style={card}>
          <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Billing</h2>
          <BillingSection
            parentId={profile.id}
            entitlementStatus={entitlement.entitlementStatus}
            currentPeriodEndsAt={entitlement.currentPeriodEndsAt}
            customerPortalUrl={customerPortalUrl}
            paddleCustomerId={profile.paddle_customer_id}
          />
        </section>
      )}

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Security</h2>
        <MfaSetup />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Passcode</h2>
        <PasscodeSetup hasPasscode={hasPasscode} />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Notifications</h2>
        <div className="flex flex-col gap-4">
          <ReminderOptInToggle currentOptIn={profile.daily_reminder_opt_in} />
          <WeeklyReportOptInToggle currentOptIn={profile.weekly_report_opt_in} />
        </div>
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Sound</h2>
        <SoundSettingsToggle />
      </section>

      <section style={card}>
        <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Danger zone</h2>
        <DeleteAccountSection />
      </section>

      <div className="flex gap-4 text-xs text-kid-text-tertiary px-1">
        <a href="/terms" className="underline hover:text-kid-text transition-colors">Terms</a>
        <a href="/privacy" className="underline hover:text-kid-text transition-colors">Privacy Policy</a>
        <a href="/refund-policy" className="underline hover:text-kid-text transition-colors">Refund Policy</a>
      </div>
    </div>
  );
}

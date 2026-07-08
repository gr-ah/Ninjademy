import { isBillingEnabled, isProductionDeploy } from "@/lib/entitlements";
import { PricingRates } from "@/components/legal/pricing-rates";

// Boilerplate assembled from confirmed business facts and current product
// behavior — not legal advice. Have a lawyer review before relying on this.
export default function TermsPage() {
  const isProd = isProductionDeploy();
  // Paddle production isn't wired up yet, so Production shows static rates
  // (no live API call, nothing that can point at Paddle sandbox) — Dev/
  // Preview keep the live Paddle-fetched display for testing.
  const showLivePricingRates = isBillingEnabled() && !isProd;

  return (
    <article className="flex flex-col gap-6 py-10">
      <div>
        <h1 className="text-lg font-semibold">Terms and Conditions</h1>
        <p className="text-sm text-fg-faint mt-1">Last updated: July 2026</p>
      </div>

      <p className="text-sm text-fg-muted">
        These Terms and Conditions (&quot;Terms&quot;) govern your use of Ninjademy
        (the &quot;Service&quot;), an adaptive learning game for children covering math,
        reading, science, writing, and coding. By creating an account or using the
        Service, you agree to these Terms.
      </p>

      <Section title="1. Acceptance of Terms">
        By accessing or using Ninjademy, you agree to be bound by these Terms. If
        you do not agree, do not use the Service.
      </Section>

      <Section title="2. Description of Service">
        Ninjademy is a gamified learning platform that adapts question difficulty
        to a child&apos;s demonstrated mastery across five subjects: math, reading,
        science, writing, and coding.
      </Section>

      <Section title="3. Accounts and Eligibility">
        Ninjademy accounts are created and managed by a parent or legal guardian.
        A parent may link a child to their account and approve a child&apos;s
        participation through Ninjademy&apos;s consent process. Parents are
        responsible for their own account and for any child account linked to it.
      </Section>

      <Section title="4. Subscription and Billing">
        Paid features are billed through Paddle.com Market Limited
        (&quot;Paddle&quot;), our authorized reseller. Paddle acts as the Merchant of
        Record for all purchases, which means Paddle handles payment processing,
        invoicing, sales tax/VAT, and is the seller you are contracting with for
        the purchase itself. Ninjademy Pro is offered as a recurring monthly or
        annual subscription that renews automatically until canceled. See our{" "}
        <a href="/refund-policy" className="underline">Refund Policy</a> for
        cancellation and refund terms.
        {isProd && (
          <ul className="list-disc pl-5 mt-2">
            <li>Monthly — $5.00 USD</li>
            <li>Annual — $50.00 USD</li>
          </ul>
        )}
        {showLivePricingRates && <PricingRates />}
      </Section>

      <Section title="5. Acceptable Use">
        You agree not to misuse the Service, attempt to disrupt it, or use it for
        any purpose other than personal, non-commercial learning.
      </Section>

      <Section title="6. Intellectual Property">
        The Ninjademy name, logo, and Service content are owned by Ninjademy.
        You may not copy, reproduce, or redistribute Service content without
        permission.
      </Section>

      <Section title="7. Termination">
        You may delete your account at any time from account settings. Deleting a
        parent account removes any linked child accounts; deleting an individual
        account removes that account&apos;s data. We may suspend or terminate
        access for violation of these Terms.
      </Section>

      <Section title="8. Disclaimers and Limitation of Liability">
        The Service is provided &quot;as is&quot; without warranties of any kind. To the
        maximum extent permitted by law, Ninjademy is not liable for indirect,
        incidental, or consequential damages arising from use of the Service.
      </Section>

      <Section title="9. Governing Law">
        These Terms are governed by the laws of British Columbia, Canada, without
        regard to conflict-of-law principles.
      </Section>

      <Section title="10. Changes to These Terms">
        We may update these Terms from time to time. Continued use of the Service
        after changes take effect constitutes acceptance of the updated Terms.
      </Section>

      <Section title="11. Contact">
        Questions about these Terms can be sent to{" "}
        <a href="mailto:support@ninjademy.ca" className="underline">
          support@ninjademy.ca
        </a>
        .
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-sm font-medium mb-2">{title}</h2>
      <div className="text-sm text-fg-muted">{children}</div>
    </section>
  );
}

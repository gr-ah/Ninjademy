// Boilerplate assembled from confirmed business facts and current product
// behavior — not legal advice. Have a lawyer review before relying on this.
export default function RefundPolicyPage() {
  return (
    <article className="flex flex-col gap-6 py-10">
      <div>
        <h1 className="text-lg font-semibold">Refund Policy</h1>
        <p className="text-sm text-fg-faint mt-1">Last updated: July 2026</p>
      </div>

      <Section title="7-Day Money-Back Guarantee">
        If you&apos;re not satisfied with your Ninjademy Pro subscription, you can
        request a full refund within 7 days of being charged.
      </Section>

      <Section title="Paddle as Merchant of Record">
        All purchases are billed through Paddle.com Market Limited
        (&quot;Paddle&quot;), which acts as the Merchant of Record and is the seller you
        transact with. Ninjademy sets this refund policy; Paddle processes the
        actual refund and handles any payment disputes.
      </Section>

      <Section title="How to Request a Refund">
        Email{" "}
        <a href="mailto:support@ninjademy.ca" className="underline">
          support@ninjademy.ca
        </a>{" "}
        with the email address used for your purchase, or use the receipt/support
        link in the payment confirmation email sent by Paddle.
      </Section>

      <Section title="Non-Refundable Cases">
        Requests made more than 7 days after the charge date are not eligible
        under this policy.
      </Section>

      <Section title="Processing Time">
        Approved refunds are processed by Paddle per Paddle&apos;s standard
        processing timelines.
      </Section>

      <Section title="Contact">
        Questions about this policy can be sent to{" "}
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
      <p className="text-sm text-fg-muted">{children}</p>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { track } from "@vercel/analytics/react";
import type { EntitlementStatus } from "@ninjademy/types";
import {
  openCheckout,
  getPricePreviewDetails,
  identifyPaddleCustomer,
  annualSavingsPercent,
  type PricePreviewDetail,
} from "@/lib/paddle-client";

interface BillingSectionProps {
  parentId: string;
  entitlementStatus: EntitlementStatus;
  currentPeriodEndsAt: string | null;
  // Resolved server-side (settings/page.tsx) from NEXT_PUBLIC_PADDLE_CUSTOMER_PORTAL_URL.
  customerPortalUrl: string | undefined;
  // Enables Paddle Retain for this customer — null until their first checkout.
  paddleCustomerId: string | null;
}

const MONTHLY_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_MONTHLY"]!;
const ANNUAL_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_ANNUAL"]!;

const STATUS_LABELS: Record<EntitlementStatus, string> = {
  free: "Free plan",
  trialing: "Free trial",
  active: "Ninjademy Pro",
  past_due: "Payment issue — Pro access ending soon",
  canceled: "Canceled — Pro access ending soon",
};

// Anything other than an unconditionally active plan can still start a fresh
// checkout — covers re-subscribing after cancellation and fixing past_due.
function canSubscribe(status: EntitlementStatus): boolean {
  return status !== "active" && status !== "trialing";
}

// Anyone with current or past subscription history can manage it (update
// payment details, view invoices, cancel) via Paddle's hosted portal.
function canManageSubscription(status: EntitlementStatus): boolean {
  return status !== "free";
}

export function BillingSection({
  parentId,
  entitlementStatus,
  currentPeriodEndsAt,
  customerPortalUrl,
  paddleCustomerId,
}: BillingSectionProps) {
  const [prices, setPrices] = useState<Record<string, PricePreviewDetail>>({});

  useEffect(() => {
    // Display only — checkout itself is always priced server-side by Paddle.
    getPricePreviewDetails([MONTHLY_PRICE_ID, ANNUAL_PRICE_ID])
      .then(setPrices)
      .catch(() => {});
  }, []);

  const monthly = prices[MONTHLY_PRICE_ID];
  const annual = prices[ANNUAL_PRICE_ID];
  const savingsPct = monthly && annual ? annualSavingsPercent(monthly.amount, annual.amount) : null;

  useEffect(() => {
    if (paddleCustomerId) void identifyPaddleCustomer(paddleCustomerId);
  }, [paddleCustomerId]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-kid-text">
        {STATUS_LABELS[entitlementStatus]}
        {currentPeriodEndsAt && entitlementStatus !== "free" && (
          <span className="text-kid-text-tertiary">
            {entitlementStatus === "active" ? " — renews " : " — access ends "}
            {new Date(currentPeriodEndsAt).toLocaleDateString()}
          </span>
        )}
      </p>
      {canSubscribe(entitlementStatus) && (
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={() => {
              track("upgrade_clicked", { source: "settings", plan: "monthly" });
              void openCheckout(MONTHLY_PRICE_ID, parentId);
            }}
            className="px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text text-sm font-bold hover:bg-brand-400 hover:text-neutral-950 focus-visible:bg-brand-400 focus-visible:text-neutral-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Monthly{monthly ? ` — ${monthly.formatted}/mo` : ""}
          </button>
          <button
            onClick={() => {
              track("upgrade_clicked", { source: "settings", plan: "annual" });
              void openCheckout(ANNUAL_PRICE_ID, parentId);
            }}
            className="relative px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text text-sm font-bold hover:bg-brand-400 hover:text-neutral-950 focus-visible:bg-brand-400 focus-visible:text-neutral-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            {savingsPct !== null && (
              <span className="absolute -top-2.5 -right-2 rounded-full bg-accent-bright px-2 py-0.5 text-[10px] font-extrabold text-[#1e1b3a] shadow whitespace-nowrap">
                Save {savingsPct}%
              </span>
            )}
            Annual{annual ? ` — ${annual.formatted}/yr` : ""}
          </button>
        </div>
      )}
      {canManageSubscription(entitlementStatus) && customerPortalUrl && (
        <div>
          <a
            href={customerPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("manage_subscription_clicked", { source: "settings" })}
            className="inline-block px-5 py-2.5 rounded-full bg-kid-surface-sunken text-kid-text text-sm font-bold hover:bg-kid-surface-sunken/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Manage subscription
          </a>
        </div>
      )}
      {canSubscribe(entitlementStatus) && (
        <p className="text-xs text-kid-text-tertiary">
          <a href="/terms" className="underline">Terms</a>
          {" · "}
          <a href="/refund-policy" className="underline">Refund Policy</a>
        </p>
      )}
    </div>
  );
}

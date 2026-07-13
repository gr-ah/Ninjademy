"use client";

import { useEffect, useState } from "react";
import { track } from "@vercel/analytics/react";
import type { Subject } from "@ninjademy/types";
import {
  openCheckout,
  getPricePreviewDetails,
  identifyPaddleCustomer,
  annualSavingsPercent,
  type PricePreviewDetail,
} from "@/lib/paddle-client";

interface PaywallScreenProps {
  subject: Subject;
  level: number;
  // The paying parent's id (not the playing child's) — see lib/paddle-client.ts.
  parentId: string;
  // Enables Paddle Retain for the parent — null for a direct child login
  // (children's own rows never have this set) or a never-subscribed parent.
  paddleCustomerId: string | null;
}

const MONTHLY_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_MONTHLY"]!;
const ANNUAL_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_ANNUAL"]!;

export function PaywallScreen({ subject, level, parentId, paddleCustomerId }: PaywallScreenProps) {
  const [prices, setPrices] = useState<Record<string, PricePreviewDetail>>({});

  useEffect(() => {
    track("paywall_viewed", { subject, level });
    track("level_locked_hit", { subject, level });
  }, [subject, level]);

  useEffect(() => {
    // Display only — checkout itself is always priced server-side by Paddle.
    // Not fatal if this fails; the buttons still work without a price label.
    getPricePreviewDetails([MONTHLY_PRICE_ID, ANNUAL_PRICE_ID])
      .then(setPrices)
      .catch(() => {});
  }, []);

  const monthly = prices[MONTHLY_PRICE_ID];
  const annual = prices[ANNUAL_PRICE_ID];
  const annualEquivalent = monthly ? monthly.amount * 12 : null;
  const annualEquivalentFormatted =
    annual && annualEquivalent !== null
      ? new Intl.NumberFormat(undefined, { style: "currency", currency: annual.currencyCode }).format(
          annualEquivalent
        )
      : null;
  const savingsPct = monthly && annual ? annualSavingsPercent(monthly.amount, annual.amount) : null;

  useEffect(() => {
    if (paddleCustomerId) void identifyPaddleCustomer(paddleCustomerId);
  }, [paddleCustomerId]);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        padding: "40px 20px",
      }}
    >
      <div
        role="dialog"
        aria-labelledby="paywall-title"
        style={{
          background: "var(--color-kid-surface, #242152)",
          border: "1px solid var(--kid-border-strong, rgba(255,255,255,.14))",
          borderRadius: "var(--kid-radius-modal)",
          padding: "40px 32px",
          textAlign: "center",
          maxWidth: 380,
          width: "100%",
        }}
      >
        <p
          id="paywall-title"
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 26,
            lineHeight: 1.15,
            color: "var(--color-accent-bright)",
            marginBottom: 8,
          }}
        >
          Great start!
        </p>
        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontSize: 14,
            color: "var(--color-kid-text-secondary, #b7b2dc)",
            marginBottom: 28,
          }}
        >
          Upgrade to Ninjademy Pro to keep training past level {level} in {subject}.
        </p>

        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => {
              track("upgrade_clicked", { subject, level, plan: "monthly" });
              void openCheckout(MONTHLY_PRICE_ID, parentId);
            }}
            className="bg-transparent text-[var(--color-kid-action)] hover:bg-[var(--color-kid-action)] hover:text-white focus-visible:bg-[var(--color-kid-action)] focus-visible:text-white active:bg-[var(--color-kid-action-hover)] active:text-white active:scale-[0.97] transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              fontFamily: "var(--font-kid)",
              padding: "10px 28px",
              minHeight: 56,
              borderRadius: "var(--kid-radius-pill)",
              border: "2px solid var(--color-kid-action)",
              cursor: "pointer",
              WebkitTapHighlightColor: "transparent",
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 700 }}>Monthly</span>
            {monthly && (
              <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.85 }}>
                {monthly.formatted}/mo
              </span>
            )}
          </button>
          <button
            onClick={() => {
              track("upgrade_clicked", { subject, level, plan: "annual" });
              void openCheckout(ANNUAL_PRICE_ID, parentId);
            }}
            className="bg-transparent text-[var(--color-kid-action)] hover:bg-[var(--color-kid-action)] hover:text-white focus-visible:bg-[var(--color-kid-action)] focus-visible:text-white active:bg-[var(--color-kid-action-hover)] active:text-white active:scale-[0.97] transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              fontFamily: "var(--font-kid)",
              padding: "10px 28px",
              minHeight: 56,
              borderRadius: "var(--kid-radius-pill)",
              border: "2px solid var(--color-kid-action)",
              cursor: "pointer",
              WebkitTapHighlightColor: "transparent",
            }}
          >
            {savingsPct !== null && (
              <span
                style={{
                  position: "absolute",
                  top: -11,
                  right: -8,
                  background: "var(--color-accent-bright)",
                  color: "#1e1b3a",
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.02em",
                  padding: "3px 9px",
                  borderRadius: "var(--kid-radius-pill)",
                  whiteSpace: "nowrap",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.25)",
                }}
              >
                Save {savingsPct}%
              </span>
            )}
            <span style={{ fontSize: 16, fontWeight: 700 }}>Annual</span>
            {annual && (
              <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.85 }}>
                {annualEquivalent !== null && annualEquivalent > annual.amount && (
                  <span style={{ textDecoration: "line-through", opacity: 0.7, marginRight: 4 }}>
                    {annualEquivalentFormatted}
                  </span>
                )}
                {annual.formatted}/yr
              </span>
            )}
          </button>
        </div>

        {/* Full nav (not Link) so the dashboard re-reads entitlements after cancelling */}
        <a
          href="/dashboard"
          onClick={() => track("paywall_dismissed", { subject, level })}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "inline-block",
            marginTop: 20,
            fontFamily: "var(--font-kid)",
            fontSize: 12,
            fontWeight: 400,
            color: "var(--color-kid-text-secondary, #b7b2dc)",
            textDecoration: "none",
            borderRadius: "var(--kid-radius-pill)",
            padding: "6px 12px",
          }}
        >
          Cancel and return to dashboard
        </a>
      </div>
    </div>
  );
}

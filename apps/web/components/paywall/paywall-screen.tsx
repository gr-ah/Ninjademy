"use client";

import { useEffect } from "react";
import { track } from "@vercel/analytics/react";
import type { Subject } from "@ninjademy/types";

interface PaywallScreenProps {
  subject: Subject;
  level: number;
}

export function PaywallScreen({ subject, level }: PaywallScreenProps) {
  useEffect(() => {
    track("paywall_viewed", { subject, level });
    track("level_locked_hit", { subject, level });
  }, [subject, level]);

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
          You&apos;ve earned White Belt!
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

        <button
          onClick={() => track("upgrade_clicked", { subject, level })}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-kid)",
            fontSize: 16,
            fontWeight: 700,
            padding: "14px 36px",
            minHeight: 56,
            borderRadius: "var(--kid-radius-pill)",
            background: "var(--color-kid-action)",
            color: "#fff",
            border: "none",
            cursor: "pointer",
          }}
        >
          Upgrade to Pro
        </button>
      </div>
    </div>
  );
}

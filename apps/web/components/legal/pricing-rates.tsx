"use client";

import { useEffect, useState } from "react";
import { getPricePreviewDetails, annualSavingsPercent, type PricePreviewDetail } from "@/lib/paddle-client";

const MONTHLY_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_MONTHLY"]!;
const ANNUAL_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_ANNUAL"]!;

// Live prices from Paddle's catalog, not hardcoded — avoids this page
// drifting out of sync with what checkout actually charges.
export function PricingRates() {
  const [prices, setPrices] = useState<Record<string, PricePreviewDetail>>({});

  useEffect(() => {
    // Fixed to USD regardless of visitor geo — this is a rates disclosure,
    // not checkout, so it shouldn't fluctuate with Paddle's geo-localization.
    getPricePreviewDetails([MONTHLY_PRICE_ID, ANNUAL_PRICE_ID], "USD")
      .then(setPrices)
      .catch(() => {});
  }, []);

  const monthly = prices[MONTHLY_PRICE_ID];
  const annual = prices[ANNUAL_PRICE_ID];
  const savingsPct = monthly && annual ? annualSavingsPercent(monthly.amount, annual.amount) : null;

  return (
    <ul className="list-disc pl-5 mt-2">
      <li>Monthly — {monthly ? `${monthly.formatted} USD` : "see checkout for current pricing"}</li>
      <li>
        Annual — {annual ? `${annual.formatted} USD` : "see checkout for current pricing"}
        {savingsPct !== null && (
          <span className="ml-2 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent-dark">
            Save {savingsPct}%
          </span>
        )}
      </li>
    </ul>
  );
}

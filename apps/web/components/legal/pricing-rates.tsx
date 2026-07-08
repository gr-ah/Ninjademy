"use client";

import { useEffect, useState } from "react";
import { getPricePreviews } from "@/lib/paddle-client";

const MONTHLY_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_MONTHLY"]!;
const ANNUAL_PRICE_ID = process.env["NEXT_PUBLIC_PADDLE_PRICE_ID_ANNUAL"]!;

// Live prices from Paddle's catalog, not hardcoded — avoids this page
// drifting out of sync with what checkout actually charges.
export function PricingRates() {
  const [prices, setPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    // Fixed to USD regardless of visitor geo — this is a rates disclosure,
    // not checkout, so it shouldn't fluctuate with Paddle's geo-localization.
    getPricePreviews([MONTHLY_PRICE_ID, ANNUAL_PRICE_ID], "USD")
      .then(setPrices)
      .catch(() => {});
  }, []);

  return (
    <ul className="list-disc pl-5 mt-2">
      <li>Monthly — {prices[MONTHLY_PRICE_ID] ? `${prices[MONTHLY_PRICE_ID]} USD` : "see checkout for current pricing"}</li>
      <li>Annual — {prices[ANNUAL_PRICE_ID] ? `${prices[ANNUAL_PRICE_ID]} USD` : "see checkout for current pricing"}</li>
    </ul>
  );
}

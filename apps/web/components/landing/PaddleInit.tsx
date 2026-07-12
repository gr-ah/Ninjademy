"use client";

import { useEffect } from "react";
import { isBillingEnabled } from "@/lib/entitlements";
import { loadPaddle } from "@/lib/paddle-client";

// Retain's one-click payment-recovery links need Paddle.js already loaded
// on whatever page a lapsed subscriber lands on from a recovery email — the
// homepage is the most likely landing target.
export function PaddleInit() {
  useEffect(() => {
    if (isBillingEnabled()) loadPaddle();
  }, []);

  return null;
}

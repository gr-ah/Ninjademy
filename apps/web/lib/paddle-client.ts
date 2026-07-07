"use client";

import { initializePaddle, type Paddle } from "@paddle/paddle-js";

let paddlePromise: Promise<Paddle | undefined> | null = null;

function getPaddle(): Promise<Paddle | undefined> {
  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token: process.env["NEXT_PUBLIC_PADDLE_CLIENT_TOKEN"]!,
      environment: process.env["NEXT_PUBLIC_PADDLE_ENV"] === "production" ? "production" : "sandbox",
    });
  }
  return paddlePromise;
}

// userId here is the paying parent's id, not the playing child's — Paddle's
// customData is how the webhook maps the completed checkout back to a user row.
export async function openCheckout(priceId: string, userId: string): Promise<void> {
  const paddle = await getPaddle();
  paddle?.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    customData: { userId },
    // Explicit, rather than relying on the account's Default Checkout URL —
    // keeps this working regardless of dashboard config, and correct across
    // every deployment origin (prod, each Vercel preview) since it's computed
    // at click time, not baked in at build time.
    settings: { successUrl: `${window.location.origin}/parent/dashboard` },
  });
}

// Localized, currency-formatted price per priceId (e.g. "$9.99"), for display
// only — checkout itself is always priced server-side by Paddle at open time.
export async function getPricePreviews(priceIds: string[]): Promise<Record<string, string>> {
  const paddle = await getPaddle();
  if (!paddle) return {};
  const result = await paddle.PricePreview({
    items: priceIds.map((priceId) => ({ priceId, quantity: 1 })),
  });
  const previews: Record<string, string> = {};
  for (const item of result.data.details.lineItems) {
    previews[item.price.id] = item.formattedTotals.total;
  }
  return previews;
}

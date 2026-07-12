"use client";

import { initializePaddle, type Paddle, type CurrencyCode } from "@paddle/paddle-js";

let paddlePromise: Promise<Paddle | undefined> | null = null;

function getPaddle(): Promise<Paddle | undefined> {
  if (!paddlePromise) {
    paddlePromise = initializePaddle({
      token: process.env["NEXT_PUBLIC_PADDLE_CLIENT_TOKEN"]!,
      environment: process.env["NEXT_PUBLIC_PADDLE_ENV"] === "production" ? "production" : "sandbox",
      // The overlay's own "payment successful" screen doesn't reliably
      // navigate away on its own even with settings.successUrl set — drive
      // the redirect ourselves so the overlay actually closes.
      eventCallback: (event) => {
        if (event.name === "checkout.completed") {
          window.location.assign(`${window.location.origin}/parent/dashboard`);
        }
      },
    });
  }
  return paddlePromise;
}

// Loads Paddle.js without identifying a customer — used on public pages
// (e.g. the homepage) so Retain's one-click payment-recovery links work for
// a lapsed subscriber landing there from a recovery email, even though the
// page itself never opens checkout.
export function loadPaddle(): void {
  void getPaddle();
}

// Enables Paddle Retain (dunning / churn-save UI) for the logged-in customer.
// Uses Update() rather than passing pwCustomer into initializePaddle() itself
// because the singleton above is created lazily by whichever caller runs
// first (openCheckout or getPricePreviews), often before the customer id is
// known. Only meaningful on the live Paddle account — sandbox loads Retain's
// code but its features don't activate.
export async function identifyPaddleCustomer(customerId: string): Promise<void> {
  const paddle = await getPaddle();
  paddle?.Update({ pwCustomer: { id: customerId } });
}

// userId here is the paying parent's id, not the playing child's — Paddle's
// customData is how the webhook maps the completed checkout back to a user row.
export async function openCheckout(priceId: string, userId: string): Promise<void> {
  const paddle = await getPaddle();
  paddle?.Checkout.open({
    items: [{ priceId, quantity: 1 }],
    customData: { userId },
    settings: { successUrl: `${window.location.origin}/parent/dashboard` },
  });
}

// Currency-formatted price per priceId (e.g. "$9.99"), for display only —
// checkout itself is always priced server-side by Paddle at open time.
// Omit currencyCode to let Paddle localize to the visitor's detected
// currency (checkout flows); pass one (e.g. "USD") where the price needs to
// read as a fixed, deterministic figure regardless of visitor geo (legal
// pages stating rates).
export async function getPricePreviews(
  priceIds: string[],
  currencyCode?: CurrencyCode
): Promise<Record<string, string>> {
  const paddle = await getPaddle();
  if (!paddle) return {};
  const result = await paddle.PricePreview({
    items: priceIds.map((priceId) => ({ priceId, quantity: 1 })),
    ...(currencyCode ? { currencyCode } : {}),
  });
  const previews: Record<string, string> = {};
  for (const item of result.data.details.lineItems) {
    previews[item.price.id] = item.formattedTotals.total;
  }
  return previews;
}

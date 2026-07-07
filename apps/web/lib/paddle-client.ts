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
  });
}

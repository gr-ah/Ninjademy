import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase-admin";

// Needs Node's crypto (HMAC) for signature verification — not available on the edge runtime.
export const runtime = "nodejs";

const GRACE_PERIOD_DAYS = 7;

interface PaddleSubscriptionData {
  id: string;
  customer_id: string;
  current_billing_period?: { ends_at?: string } | null;
  custom_data?: { userId?: string } | null;
}

interface PaddleWebhookBody {
  event_type: string;
  data: PaddleSubscriptionData;
}

function verifySignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(";").map((kv) => kv.split("=") as [string, string])
  );
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(h1, "hex");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(req: Request): Promise<NextResponse> {
  const rawBody = await req.text();
  const secret = process.env["PADDLE_WEBHOOK_SECRET"];
  if (!secret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  if (!verifySignature(rawBody, req.headers.get("Paddle-Signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: PaddleWebhookBody;
  try {
    body = JSON.parse(rawBody) as PaddleWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const userId = body.data.custom_data?.userId;
  if (!userId) return NextResponse.json({ received: true });

  const admin = createAdminClient();
  const now = new Date();

  switch (body.event_type) {
    case "subscription.created":
    case "subscription.activated":
      await admin
        .from("users")
        .update({
          entitlement_status: "active",
          paddle_customer_id: body.data.customer_id,
          paddle_subscription_id: body.data.id,
          current_period_ends_at: body.data.current_billing_period?.ends_at ?? null,
          grace_period_ends_at: null,
        })
        .eq("id", userId);
      break;

    case "subscription.updated":
      await admin
        .from("users")
        .update({
          current_period_ends_at: body.data.current_billing_period?.ends_at ?? null,
        })
        .eq("id", userId);
      break;

    case "subscription.past_due": {
      const gracePeriodEndsAt = new Date(now.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
      await admin
        .from("users")
        .update({
          entitlement_status: "past_due",
          grace_period_ends_at: gracePeriodEndsAt.toISOString(),
        })
        .eq("id", userId);
      break;
    }

    case "subscription.canceled":
      // current_period_ends_at is left untouched — access holds until the paid period ends.
      await admin.from("users").update({ entitlement_status: "canceled" }).eq("id", userId);
      break;

    case "subscription.resumed":
      await admin
        .from("users")
        .update({ entitlement_status: "active", grace_period_ends_at: null })
        .eq("id", userId);
      break;

    default:
      break;
  }

  return NextResponse.json({ received: true });
}

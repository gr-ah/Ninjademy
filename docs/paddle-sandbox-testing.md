# Paddle sandbox testing — dev environment runbook

Companion to `docs/paddle-monetization-plan.md` and `docs/ninjademy-entitlement-model.md`. This is the concrete, step-by-step guide for testing the Phase 3 checkout + webhook integration against Paddle's sandbox at `https://sandbox-vendors.paddle.com/`.

## 1. Create the sandbox vendor account

Sandbox is a fully isolated Paddle environment — no real cards are ever charged, and it has its own account separate from a live `paddle.com` vendor account. Sign up at `https://sandbox-vendors.paddle.com/`.

## 2. Catalog

- **Catalog → Products** → create "Ninjademy Pro".
- Add two **prices** on that product: Monthly and Annual (discount the annual price ~2 months to push it). Copy each price ID (`pri_...`).

## 3. Client-side token

- **Developer Tools → Authentication** → create a client-side token. Copy it (starts with `test_` in sandbox).

## 4. Approve the dev domain

- **Checkout → Checkout Settings** → add the dev Vercel deployment's domain. Approval is instant in sandbox (no manual review, unlike production).

## 5. Webhook destination

- **Developer Tools → Notifications** → create a destination.
- URL: `https://<dev-vercel-url>/api/webhooks/paddle`
- Subscribe to: `subscription.created`, `subscription.activated`, `subscription.updated`, `subscription.past_due`, `subscription.canceled`, `subscription.resumed`.
- Copy the destination's signing secret.

**Gotcha — Vercel Deployment Protection**: if the `ninjademy-web` project has Vercel Authentication (SSO) enabled, it intercepts *every* unauthenticated request to the deployment — including Paddle's webhook — before it reaches our route, redirecting to `vercel.com/sso-api` instead (visible as a `302` in Paddle's Notifications → Logs). Fix: Vercel → Project Settings → Deployment Protection → **Protection Bypass for Automation** → generate a secret, then append it to the webhook URL as a query param: `.../api/webhooks/paddle?x-vercel-protection-bypass=<secret>`. This doesn't require any code change — our signature verification runs against the raw POST body, which the query string doesn't touch.

## 6. Environment variables

Set these in **Vercel → Project Settings → Environment Variables**, scoped to the environment tied to the `dev` branch, and mirror them in `apps/web/.env.local` for `npm run dev:web`:

```
NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=test_...
NEXT_PUBLIC_PADDLE_ENV=sandbox
NEXT_PUBLIC_PADDLE_PRICE_ID_MONTHLY=pri_...
NEXT_PUBLIC_PADDLE_PRICE_ID_ANNUAL=pri_...
NEXT_PUBLIC_PADDLE_CUSTOMER_PORTAL_URL=https://sandbox-customer-portal.paddle.com/login/cpl_...
PADDLE_WEBHOOK_SECRET=ntfset_...
NEXT_PUBLIC_BILLING_ENABLED=true
```

`NEXT_PUBLIC_PADDLE_CUSTOMER_PORTAL_URL` is Paddle's reusable Customer Portal login link (**Customer Portal → Settings** in the sandbox dashboard) — customers verify by email, then can update payment details, view invoices, or cancel. It gates the "Manage subscription" button in `BillingSection` (`apps/web/components/parent/billing-section.tsx`); leave it unset in Production until the live (non-sandbox) portal link is created, and the button stays hidden.

**`NEXT_PUBLIC_BILLING_ENABLED` is required for any of this to work at all** — it's the Production kill-switch (`lib/entitlements.ts`, `isBillingEnabled()`). It defaults to disabled (both the level-cap gate and all checkout UI) so a real Production deploy never locks a customer behind a paywall before Paddle production is configured. Set it to exactly `true` in the `dev` environment (and locally) to test; leave it unset in Production until Paddle production is ready, then flip it on there too.

## 7. Test the loop end-to-end

1. Log in as a test parent account with a child whose `parent_id` is set to that parent.
2. As the child, play a subject up to the free cap (level 2 — see `apps/web/lib/entitlements.ts`) and advance to level 3. The paywall screen should render instead of a new session.
3. Click **Monthly** or **Annual**. The Paddle.js checkout overlay opens.
4. Complete checkout with the sandbox test card: `4242 4242 4242 4242`, any future expiry, CVC `100`, any billing details.
5. In the Paddle dashboard: **Developer Tools → Notifications → Logs** — the destination should show a `200` response within seconds.
6. In Supabase: the **parent's** `users` row should now have `entitlement_status = active`, `paddle_customer_id`, `paddle_subscription_id`, and `current_period_ends_at` populated. The child's own row is untouched — entitlement resolves through `parent_id` (`getEntitlement` in `apps/web/lib/queries/users.ts`).
7. Reload `/play/[subject]` as the child — a session should start instead of the paywall.

## 8. Cancel and past_due

- **Cancel**: in the Paddle sandbox dashboard, find the subscription under Customers and cancel it. Confirm the webhook fires `subscription.canceled` and `entitlement_status` becomes `canceled` while `current_period_ends_at` is left untouched — access should hold until that date (`hasProAccess` in `apps/web/lib/entitlements.ts`). To test the boundary, manually set `current_period_ends_at` to a past timestamp in Supabase and confirm access is then denied.
- **Past due**: Paddle's Notifications destination page has a **"Send test event"** button — use it to fire a `subscription.past_due` event without waiting for a real billing cycle. Confirm `entitlement_status` becomes `past_due` and `grace_period_ends_at` is set ~7 days out.

## Scope note

This covers **web only**. Mobile's paywall (`apps/mobile/app/(game)/[subject].tsx`) still renders an inline locked state with no checkout action — native/wrapped in-app purchase rules are Phase 5 per `docs/ninjademy-paddle-plan.md` and are out of scope here.

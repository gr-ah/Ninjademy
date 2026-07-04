# Ninjademy — Freemium → Paddle Monetization Plan

**Stack assumption:** Next.js on Vercel, web-first (PWA/browser), audience US + Europe.
**Core principle:** Build the *entitlement* layer first. Payments are an additive layer that only flips an internal flag.

---

## The mental model

```
Level access  ──reads──▶  entitlement (isPro in YOUR db)  ◀──writes──  Paddle webhook
   (Phase 1-2)                    (source of truth)                      (Phase 3-4)
```

Your app never asks Paddle "is this user paid?" at play-time. It reads *your own* database. Paddle's only job is to keep that database honest via webhooks. This keeps the free app fully shippable before any payment code exists, and makes payments swappable later.

---

## Phase 1 — Freemium core (no payments at all)

Goal: a complete, playable free app where content is gated by a flag you control manually.

1. **User accounts.** `subscription_status` = `free | active | past_due | canceled` lives on the **parent** row only, default `free`. Ninjademy's account model is parent-owned: under-13 students have no email and can't hold a payment method, so a family's entitlement is the parent's subscription, not each child's. A parent with 3 kids needs exactly one subscription, not 3.
2. **Content gating.** Tag each level/character/belt as `free` or `pro`. Gate server-side, not just in UI — the API that serves level data must check status. For a student request, resolve entitlement through `parent_id` to the owning parent's `subscription_status` (the same lookup pattern already used for delegate mode / consent checks) rather than reading a status off the student row. Client-side hiding alone is trivially bypassed.
3. **The paywall component.** When a `free` user hits a `pro` level, show an upgrade screen. For now the button does nothing (or logs an event). This is a real, styleable surface you'll wire up in Phase 3.
4. **Admin override.** Give yourself a way to manually set `subscription_status = active` on a user (admin panel or DB edit). This lets you test the *entire* gated experience today, and comp free access to testers/family.

**Exit criteria:** You can flip a flag by hand and watch a user gain/lose access to Pro levels. No Paddle involved yet.

---

## Phase 2 — Instrument the funnel

Goal: know where users hit the wall before you charge for crossing it.

- Track events: `paywall_viewed`, `upgrade_clicked`, `level_locked_hit`.
- Note *which* level triggers the most paywall views — that's your natural free/pro boundary. Adjust how many free levels you give away based on real behavior, not a guess.
- Decide your free/paid split now (e.g. first belt free, belts 2–10 gated), because it affects pricing psychology in Phase 3.

**Why before payments:** Changing the free/pro line is free now and expensive after people are paying against a specific boundary.

---

## Phase 3 — Paddle integration (web checkout)

Goal: real money in, flag flips automatically.

### 3a. Paddle account + catalog
- Create a **Paddle Billing** account (not Paddle Classic — it's being sunset).
- Catalog → Products → create "Ninjademy Pro".
- Add two **prices** on that product: Monthly and Annual (annual should be discounted ~2 months to push it). Copy each `pri_XXXX` ID.
- Developer Tools → Authentication → create a **client-side token** (`live_XXXX` / sandbox equivalent).
- Checkout → Website Approval → add your Vercel domain (instant in sandbox; manual review in production).

### 3b. Checkout flow
Two options — pick based on how custom you want it:

| Option | What it is | Use when |
|---|---|---|
| **Hosted checkout / payment link** | Paddle-hosted page you link to | Fastest; fine for launch |
| **Paddle.js overlay/inline** | Checkout embedded in your own page | More control, better conversion |

For web-first launch, **Paddle.js overlay** is the sweet spot: load `@paddle/paddle-js`, call `Paddle.Checkout.open({ items: [{ priceId }], customData: { userId } })`. The `customData.userId` is critical — it's how the webhook maps the payment back to *your* user.

### 3c. Webhooks (the actual source of truth)
Set up a Next.js API route (e.g. `/api/webhooks/paddle`) subscribed to these Paddle events:

- `subscription.activated` / `subscription.created` → set user `active`
- `subscription.updated` → sync status
- `subscription.canceled` → set `canceled` (usually keep access until period end)
- `subscription.past_due` → set `past_due` (dunning)
- `transaction.completed` → confirm payment

**Verify the webhook signature** on every request (Paddle signs them — reject unsigned/invalid). Then update the user row keyed by the `userId` you passed in `customData`. That flag flip is the entire integration payoff.

### 3d. Customer portal
Paddle provides a hosted customer portal for users to update cards / cancel. Link to it from account settings. Don't build billing management yourself.

**Exit criteria:** A real (sandbox) card completes checkout → webhook fires → user's `subscription_status` becomes `active` → Pro levels unlock, no manual step.

### Sandbox testing
Paddle sandbox test card: `4242 4242 4242 4242`, any future expiry, CVC `100`. Test the full loop including cancel and past_due before going live.

---

## Phase 4 — Harden & go live

- **Grace/dunning:** decide what `past_due` users see (keep access N days, show a "update payment" banner). Paddle retries failed payments automatically.
- **Proration & upgrades:** monthly→annual switches — let Paddle handle proration.
- **Refund policy:** as MoR, Paddle handles refund mechanics; you set the policy.
- **Reconciliation job:** a nightly cron that re-pulls subscription status from Paddle's API and corrects any drift from missed webhooks. Cheap insurance.
- **Production domain approval** in Paddle before launch.
- **Legal pages:** terms + privacy + refund policy (Paddle's Web Monetization Kit ships starter versions).

---

## Phase 5 — Mobile (only when you wrap/ship native)

This is where the App Store rules you avoided by going web-first re-enter. Plan, don't build yet.

**Note:** `apps/mobile` already exists as a real native Expo/React Native app (its own game screens, dashboard, auth) — it is not a wrapped/WebView version of the web app. That means the "native/wrapped" IAP rules below apply the moment gated Pro content is exposed on mobile, not on some deferred future date. If mobile ships gating before this phase is otherwise addressed, treat that as pulling Phase 5 forward, not skipping it.

- **PWA in mobile browser:** no App Store involved → Paddle web checkout works exactly as on desktop. Zero change. This is your cheapest "mobile" path.
- **Native/wrapped iOS or Android app:** Apple/Google require *their* in-app purchase for digital goods **except**:
  - **US:** post-*Epic v. Apple*, you may link out to external (Paddle) checkout. Deeplink back into the app after purchase.
  - **EU:** DMA permits external payment, but Apple attaches disclosure sheets / warning labels that hurt conversion.
  - **Rest of world:** still IAP-only for in-app digital goods.
- **Pattern:** open Paddle hosted checkout as a URL, pass `userId` in the URL, listen for the deeplink return, verify via your existing webhook/backend. Same entitlement system from Phase 1 — nothing about your gating changes.
- **Consider RevenueCat** as an abstraction if you end up mixing Paddle (web/US/EU) with native IAP (rest of world) — it unifies entitlements across both so your app still reads one `isPro`.

---

## What to build in what order (the short version)

1. Accounts + `subscription_status` field + server-side level gating + **manual admin flag**
2. Funnel events → set your free/pro boundary from real data
3. Paddle Billing catalog → Paddle.js checkout with `customData.userId` → **signed webhook flips the flag** → customer portal
4. Dunning, reconciliation cron, legal pages, production domain approval → launch
5. (Later) PWA = free; native app = region-aware external checkout, reuse same entitlement layer

The freemium app is real and testable after Phase 1. Everything after that only touches how the flag gets flipped — never how access is read.

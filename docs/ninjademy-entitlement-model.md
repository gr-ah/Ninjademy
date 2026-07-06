# Ninjademy — Entitlement Model (Paddle Plan Addendum)

Companion to `docs/paddle-monetization-plan.md`. This specifies the entitlement layer referenced in Phase 1, and shows how the per-subject belt caps and the optional trial resolve through **one** access check that Paddle only ever *feeds*, never *gates*.

---

## The one idea: two orthogonal dimensions

Access is the AND/OR of two things that never entangle:

```
              ┌─────────────────────────────┐
              │  Is this level in the FREE   │   ← content config (static, per subject)
   allow  ◀── │  floor for its subject?      │
    if        └─────────────────────────────┘
   EITHER                 OR
   is true    ┌─────────────────────────────┐
              │  Does the user hold an       │   ← entitlement state (dynamic, per user)
              │  active entitlement?         │      fed by app (trial) + Paddle (sub)
              └─────────────────────────────┘
```

- **Dimension 1 — content tier.** Each subject is free through a level cap (Option 1). Static config. Never changes per user.
- **Dimension 2 — entitlement state.** `free | trialing | active | past_due | canceled`. Dynamic. The app sets `trialing`; Paddle webhooks set the rest.

"Trial extends access" is not special-cased anywhere. `trialing` is simply one of the states the entitlement check returns `true` for. That's the whole trick.

---

## Data model

```typescript
// ── Dimension 1: content config (static; a config file or `subjects` table) ──
type Subject = {
  slug: string;          // "math", "reading", "science"
  freeLevelCap: number;  // free through this level, e.g. 10 = White Belt complete
};

const SUBJECTS: Record<string, Subject> = {
  math:    { slug: "math",    freeLevelCap: 10 },
  reading: { slug: "reading", freeLevelCap: 10 },
  // ...one entry per subject; caps can differ per subject
};

// ── Dimension 2: per-user entitlement (dynamic) ──
type EntitlementStatus = "free" | "trialing" | "active" | "past_due" | "canceled";

type User = {
  id: string;
  entitlementStatus: EntitlementStatus;   // default "free"
  trialEndsAt: Date | null;               // set when a trial starts
  trialUsed: boolean;                     // prevents repeat trials (default false)
  gracePeriodEndsAt: Date | null;         // dunning window while past_due
  currentPeriodEndsAt: Date | null;       // keep access until here when canceled
  paddleCustomerId: string | null;
  paddleSubscriptionId: string | null;
};
```

Entitlement is **global**, not per-subject: one subscription lifts every subject's cap at once. Simpler than per-subject entitlements, and it's what makes the "keep giving free entry belts in new subjects" retention play work — a `free` user still has real content open across every subject below its cap.

---

## The single gate (the heart of it)

Every content request goes through this, **server-side**. Client-side hiding is cosmetic only.

```typescript
function freeLevelCap(subjectSlug: string): number {
  return SUBJECTS[subjectSlug].freeLevelCap;
}

// Does the user currently hold a paid-equivalent entitlement?
// `trialing` returning true here IS "trial extends access" — nothing else needed.
function hasProAccess(user: User, now = new Date()): boolean {
  switch (user.entitlementStatus) {
    case "active":    return true;
    case "trialing":  return user.trialEndsAt        !== null && now < user.trialEndsAt;
    case "past_due":  return user.gracePeriodEndsAt  !== null && now < user.gracePeriodEndsAt;
    case "canceled":  return user.currentPeriodEndsAt!== null && now < user.currentPeriodEndsAt;
    default:          return false; // "free"
  }
}

// The gate every level request passes through.
function canAccessLevel(user: User, subjectSlug: string, level: number, now = new Date()): boolean {
  // 1. Free floor — always open, no entitlement required (Option 1 backbone).
  if (level <= freeLevelCap(subjectSlug)) return true;
  // 2. Beyond the floor — requires sub OR trial OR grace.
  return hasProAccess(user, now);
}
```

Note the **lazy evaluation**: an expired trial fails `now < trialEndsAt` automatically, so the gate is correct the instant the trial lapses — even before any cron flips the stored status. The cleanup cron (below) is only for tidy display, never for correctness.

---

## How Paddle feeds Dimension 2

Your `/api/webhooks/paddle` route (Phase 3) verifies the signature, looks up the user by `customData.userId`, and maps events to status:

| Paddle event | New `entitlementStatus` | Fields to set |
|---|---|---|
| `subscription.activated` | `active` | `paddleSubscriptionId`, `currentPeriodEndsAt`; clear `trialEndsAt` |
| `subscription.updated` | (sync) | refresh `currentPeriodEndsAt` |
| `subscription.past_due` | `past_due` | `gracePeriodEndsAt = now + N days` |
| `subscription.canceled` | `canceled` | `currentPeriodEndsAt = end of paid period` (access held until then) |
| `subscription.resumed` | `active` | clear grace fields |
| `transaction.completed` | (confirm) | reconcile payment |

The reconciliation cron already in the plan re-pulls status from Paddle nightly and corrects any drift from missed webhooks — it writes into these same fields, so it needs no special-casing for trials.

---

## The trial: app-managed, no card (recommended)

Per the retention research, offer the trial **at the paywall moment** (when a `free` user hits a subject's cap), as a no-credit-card accelerator. This keeps it a pure entitlement-layer concept — **Paddle isn't involved until the user actually pays.**

```typescript
function startTrial(user: User): void {
  if (user.trialUsed) throw new Error("trial already used");
  if (user.entitlementStatus !== "free") throw new Error("not eligible");
  user.entitlementStatus = "trialing";
  user.trialEndsAt = addDays(new Date(), 7);
  user.trialUsed = true;                 // abuse guard: one trial per user, ever
}
```

Paywall CTA switches on trial eligibility:

```typescript
function paywallCTA(user: User): "start_free_trial" | "subscribe" {
  return (!user.trialUsed && user.entitlementStatus === "free")
    ? "start_free_trial"  // accelerator, shown at the level-cap moment
    : "subscribe";        // trial spent or expired → Paddle checkout
}
```

**Conversion path.** A `trialing` user (or a trial-expired `free` user) taps Subscribe → Paddle.js checkout with `customData.userId` → `subscription.activated` webhook → status becomes `active`. Access is continuous; the trial just rolls into paid.

**Cleanup cron (display only).** Nightly: any user with `entitlementStatus = "trialing"` and `now >= trialEndsAt` → set back to `"free"`. The gate was already denying them via lazy eval; this only keeps the stored value honest for UI/analytics.

### Alternative: Paddle-managed trial (card upfront)
Configure the trial on the Paddle *price* instead. Paddle collects the card, emits `trialing`, and auto-converts to paid at trial end. Higher conversion, more friction — worse fit for a parent-facing kids app, and it couples the trial to Paddle. Use only if you later want opt-out (card-required) trials for higher-intent cohorts.

### Refinement: preserve remaining trial days on early conversion
If a user subscribes mid app-managed trial, the simplest behavior charges immediately (they chose to). If you'd rather not "burn" their remaining free days, pass the remaining window as a Paddle-side trial on the checkout so the first charge defers to `trialEndsAt`. Nice-to-have, not launch-critical.

---

## Where this slots into the plan's phases

- **Phase 1** — build `SUBJECTS` config + `canAccessLevel` + `hasProAccess` with only `free`/`active`, plus the **manual admin toggle** (set `active` by hand). Fully testable, zero Paddle, zero trial.
- **Phase 3** — the webhook starts writing `active | past_due | canceled` into the same fields. No change to the gate.
- **Add trial (Phase 3.5)** — introduce the `trialing` state, `startTrial`, the CTA switch, and the cleanup cron. Because `hasProAccess` already routes on status, this is additive — the gate signature never changes.

The invariant to protect: **nothing reads Paddle at play-time, and nothing about the trial touches `canAccessLevel`.** Access is always "free floor OR entitlement," and the entitlement's origin (admin, Paddle, or app-side trial) is irrelevant to the gate.

---

## Operational note: manual override (Phase 1)

Phase 1 ships with a column-level privilege lock (see `037_entitlements.sql`) that revokes `UPDATE` on the entitlement columns from the `authenticated` role — a user's own Supabase client cannot self-grant access. Flip a user to `active` for testing or comping via the Supabase SQL editor (or any service-role client), which bypasses that restriction:

```sql
update public.users set entitlement_status = 'active' where email = '<email>';
```

To revert:

```sql
update public.users set entitlement_status = 'free' where email = '<email>';
```

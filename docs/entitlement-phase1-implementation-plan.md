# Entitlement Model — Phase 1 Implementation Plan

Companion to `docs/paddle-monetization-plan.md` and `docs/ninjademy-entitlement-model.md`. This is the concrete implementation plan for the Phase 1 slice of the entitlement model, as reviewed and approved.

## Context

`docs/paddle-monetization-plan.md` and `docs/ninjademy-entitlement-model.md` (the latter an addendum specifying the entitlement layer in precise detail) define a freemium model: content is free up to a per-subject level cap, and a per-user entitlement (manually flipped today, Paddle-fed later) unlocks everything beyond it. Both docs agree Phase 1 is payment-free: DB field + server-side gate + a real (non-functional-CTA) paywall screen + a manual override for testing/comping access. This plan implements exactly that slice — nothing Paddle-related, nothing trial-related in terms of *behavior* (though the schema will support `trialing` per the entitlement doc's design so no second migration is needed in Phase 3.5).

Decisions already made with the user:
- **Schema**: add the full column set now (`entitlement_status`, `trial_ends_at`, `trial_used`, `grace_period_ends_at`, `current_period_ends_at`, `paddle_customer_id`, `paddle_subscription_id`), even though only `free`/`active` are reachable until later phases — cheap now, avoids a second migration later, and lets `hasProAccess` be written exactly as the doc specifies.
- **Analytics**: bundle Phase 2's funnel events (`paywall_viewed`, `level_locked_hit`, `upgrade_clicked`) now, via `@vercel/analytics` `track()` (already a web dependency, `apps/web/package.json:22`). **Mobile has zero analytics/tracking library installed** (confirmed — no posthog/amplitude/segment/etc. in `apps/mobile/package.json`), and adding one needs approval per `CLAUDE.md` ("never introduce new dependencies without approval"). So funnel events ship for **web only**; mobile gets the correct gate + a paywall screen but no event firing. Flagging this gap explicitly rather than silently skipping it.
- **Admin override**: SQL runbook only (documented `UPDATE` statement run via Supabase SQL editor / service role) — no new admin API route.

## Key finding: two duplicated session-creation code paths

Session creation is implemented **twice** and must be gated in **both** places:
- **Web** (`apps/web/app/(kid)/play/[subject]/page.tsx:63-90`) — a server component that calls `createSession()` directly for the initial page render. It does **not** go through the API route.
- **Mobile** (`apps/mobile/lib/game-api.ts` → `POST /api/sessions` → `apps/web/app/api/sessions/route.ts`) — the API route mobile actually hits.

Both branches only need gating in the "no open session, about to create a new one" path — resuming an already-open session was already validated when it was created, so no re-check needed there (matches the doc's point that lazy-eval keeps things correct without needing to touch every read path).

## Security finding: RLS gap on the `users` table

`supabase/migrations/001_initial_schema.sql:84-85` has:
```sql
create policy "users: own row" on public.users for all using (auth.uid() = id);
```
`for all` with no `with check` means an authenticated user's own Supabase client could currently `UPDATE` their own row's new entitlement columns directly (e.g. set `entitlement_status = 'active'` themselves), completely bypassing the gate. This must be closed with a column-level privilege revoke in the same migration — it's a required correctness fix, not optional hardening.

## Files to add/change

**1. `supabase/migrations/022_entitlements.sql`** (new)
```sql
create type entitlement_status as enum ('free', 'trialing', 'active', 'past_due', 'canceled');

alter table public.users
  add column entitlement_status entitlement_status not null default 'free',
  add column trial_ends_at timestamptz,
  add column trial_used boolean not null default false,
  add column grace_period_ends_at timestamptz,
  add column current_period_ends_at timestamptz,
  add column paddle_customer_id text,
  add column paddle_subscription_id text;

-- Prevent self-service upgrades: only service_role (webhooks/admin, Phase 3+) may write these.
-- SELECT stays covered by the existing "users: own row" policy so the gate can still read status
-- with the request-scoped client.
revoke update (
  entitlement_status, trial_ends_at, trial_used,
  grace_period_ends_at, current_period_ends_at,
  paddle_customer_id, paddle_subscription_id
) on public.users from authenticated;
```

**2. `packages/types/src/index.ts`** — add `export type EntitlementStatus = "free" | "trialing" | "active" | "past_due" | "canceled";`. Not added to the shared `User` interface (that type is already a client-safe projection with no `parent_id` etc. — keep it that way; entitlement/paddle fields stay server-side only).

**3. `apps/web/lib/entitlements.ts`** (new) — pure functions per the doc, reusing `Subject` from `@ninjademy/types` and `LEVELS_PER_BELT` from `lib/belts.ts`:
```ts
export const FREE_LEVEL_CAP: Record<Subject, number> = {
  math: 10, reading: 10, science: 10, writing: 10, coding: 10, // White Belt complete
};

export interface EntitlementRow {
  entitlementStatus: EntitlementStatus;
  trialEndsAt: string | null;
  gracePeriodEndsAt: string | null;
  currentPeriodEndsAt: string | null;
}

export function freeLevelCap(subject: Subject): number { return FREE_LEVEL_CAP[subject]; }

export function hasProAccess(e: EntitlementRow, now = new Date()): boolean {
  switch (e.entitlementStatus) {
    case "active": return true;
    case "trialing": return e.trialEndsAt !== null && now < new Date(e.trialEndsAt);
    case "past_due": return e.gracePeriodEndsAt !== null && now < new Date(e.gracePeriodEndsAt);
    case "canceled": return e.currentPeriodEndsAt !== null && now < new Date(e.currentPeriodEndsAt);
    default: return false; // "free"
  }
}

export function canAccessLevel(e: EntitlementRow, subject: Subject, level: number, now = new Date()): boolean {
  if (level <= freeLevelCap(subject)) return true;
  return hasProAccess(e, now);
}
```

**4. `apps/web/lib/queries/users.ts`** — add `getEntitlement(supabase, userId)` following the existing `getChildren`/`verifyChildOwnership` pattern (select the 4 columns above, map snake_case → `EntitlementRow`).

**5. Wire the gate into both session-creation paths**, right before the `createSession(...)` call in each (i.e. inside the `if (!openSession?.id)` branch, after `currentLevel` is known):
- `apps/web/app/(kid)/play/[subject]/page.tsx:81` — fetch entitlement via `getEntitlement`, call `canAccessLevel(entitlement, subject, currentLevel)`; if `false`, return `<PaywallScreen subject={subject} level={currentLevel} />` instead of creating a session (same pattern as the existing "No questions available" early-return at lines 67-79).
- `apps/web/app/api/sessions/route.ts:82` (the `!openSession?.id || !sessionId!` branch) — same check; if `false`, return `NextResponse.json<ApiResponse<null>>({ data: null, error: "PAYWALL_REQUIRED" }, { status: 402 })`.

**6. Paywall UI — web**: `apps/web/components/paywall/paywall-screen.tsx` (new, `"use client"`). Visual convention: reuse the kid-facing fixed-overlay pattern from `apps/web/components/kid/belt-up-modal.tsx` (`role="dialog" aria-modal="true"`, `--color-kid-surface` CSS vars) rather than the parent-facing native `<dialog>` pattern, since `/play/*` is kid-facing. On mount, fire `track("paywall_viewed", { subject, level })` and `track("level_locked_hit", { subject, level })`; CTA button fires `track("upgrade_clicked", { subject, level })` and is otherwise a no-op (per the doc: "For now the button does nothing").

**7. Paywall UI — mobile**: no modal precedent exists in the mobile app (confirmed — no `Alert.alert`/`<Modal>` usage anywhere), so add a full-screen locked state inline, matching the existing inline-error convention in `apps/mobile/app/(game)/[subject].tsx`. In `startSession`'s catch handler (`apps/mobile/app/(game)/[subject].tsx`, currently branches on `NetworkError` only), add a branch: `err instanceof ApiError && err.status === 402` → render the locked state instead of `setLoadError(err.message)`. `ApiError` already carries `.status` (`apps/mobile/lib/game-api.ts`), so no changes needed there beyond the route returning 402.

**8. Tests**
- `apps/web/__tests__/lib/entitlements.test.ts` (new) — exhaustive cases for `hasProAccess` (all 5 statuses, boundary timestamps) and `canAccessLevel` (at/below/above cap, combined with each status).
- `apps/web/__tests__/api/sessions.test.ts` (new, following the mocking pattern in the existing `apps/web/__tests__/api/answer.test.ts`) — covers: free user at level 11 → 402 `PAYWALL_REQUIRED`; free user at level 10 → session created normally; `active` user at level 11 → session created normally.

**9. Docs** — append an "Operational note: manual override" section to `docs/ninjademy-entitlement-model.md` with the exact SQL runbook:
```sql
update public.users set entitlement_status = 'active' where email = '<email>';
```
(Run via Supabase SQL editor or service-role client — the new column-privilege revoke means this cannot be done via a user-scoped client, which is the point.)

## Verification

1. `cd apps/web && npx vitest run __tests__/lib/entitlements.test.ts __tests__/api/sessions.test.ts`
2. `npm run typecheck && npm run lint`
3. Manual: apply the migration locally, create a test user, drive them to level 11 in any subject (or directly `update subject_levels set level = 11`), confirm the web `/play/[subject]` route renders the paywall instead of starting a session, then run the SQL override to set `entitlement_status = 'active'` and confirm play resumes.
4. `cd apps/web && npm run test:e2e` (full existing suite must still pass — this change touches a hot path (`/play/[subject]` and `POST /api/sessions`) so no regression in the untouched free-tier flow is critical).

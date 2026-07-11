# Phase 1 — Rollout & Rollback Plan

Drafted 2026-07-09 for the "Decide rollout (soft launch vs full) and a rollback plan" item in
`docs/LAUNCH.md` §5. This is a draft for review, not a final decision — the choices in
"Open decisions" below are the user's to make.

## Relevant current state

- **Billing is off in production regardless of rollout choice.** `isBillingEnabled()`
  (`apps/web/lib/entitlements.ts:30`) reads `NEXT_PUBLIC_BILLING_ENABLED`, which defaults to
  unset/`false` — the whole app is free for every user until that flag is flipped on. This
  isn't a rollout lever we need to build; it already exists.
- **Paddle production isn't approved yet either way.** `docs/paddle-monetization-plan.md` and
  `docs/ninjademy-paddle-plan.md` both list "Website Approval" (Paddle's manual production-domain
  review) as a prerequisite that hasn't happened. So "full launch" today still means "free
  product, no live billing" — billing turns on later as its own follow-up step, not something
  gated by the rollout decision here.
- **No user-gating mechanism exists** (no waitlist, invite codes, or allowlist). Anyone who
  finds the URL can sign up today. A "soft launch" therefore has to be enforced by
  **who we tell**, not by a technical gate — unless we decide to build one (see Open decisions).
- **No error monitoring exists yet** (checked both `package.json`s — no Sentry/Bugsnag/etc.).
  This matters for rollout risk: without it, the first signal of a production bug is a parent
  report, not a dashboard alert. This is the strongest argument for going soft first.
- **Schema changes are rollback-safe today.** Every migration in `supabase/migrations/` is
  additive (new tables/columns/policies/cron) — none contains `DROP TABLE`, `DROP COLUMN`, or a
  destructive `ALTER COLUMN`. That means rolling the *app* back to a previous version is safe
  even after the *database* has moved forward: older code simply ignores columns it doesn't
  know about. This removes the usual hardest part of a rollback plan (no down-migrations to
  write or maintain).

## Decision (2026-07-09): soft launch, comms-only

Confirmed with the user: soft launch first, enforced by comms (who gets the link) rather than
a technical gate. No invite-code/waitlist system will be built.

## Rollout recommendation: soft launch first

Given no error monitoring and this being the first real production traffic, recommend a
**comms-controlled soft launch**: ship to production now (code is already there), but limit
who's told about it for an initial window — a small parent group you already have a
relationship with — before any broader announcement. No new gating code needed for this;
it's entirely about who gets the link.

**Exit criteria to go from soft → full** (proposed, needs your sign-off):
- No P0/P1 bugs reported in the soft-launch window
- Core loop confirmed working end-to-end by real users on real devices (sign-up → consent
  flow → play a session → parent dashboard shows it)
- Comfortable relying on parent-reported bugs as the safety net for that window, given no
  automated error monitoring yet

## Rollback plan

**Web (Vercel) — fast, safe, no code changes needed:**
- `vercel rollback --token=$VERCEL_TOKEN_PROD` (or promote a previous deployment from the
  Vercel dashboard) instantly repoints production traffic at the last known-good build.
  Since schema changes are additive-only, an older app build stays compatible with a newer
  database — no coordinated DB rollback required.

**Database (Supabase) — roll forward, don't roll back:**
- No down-migrations exist and none are recommended — writing/maintaining them is added
  surface area for a launch-week problem that's better solved by shipping a forward-fixing
  migration (this matches the "additive only" pattern already used for every migration in
  this repo).
- If a migration itself causes an incident (rare, since none are destructive), the fix is a
  new forward migration reverting the specific change, applied through the normal
  `migrate-prod` gate (already requires manual approval on the `Production – ninjademy-prod`
  environment).

**Circuit breakers already in place (no new code):**
- `NEXT_PUBLIC_BILLING_ENABLED` — kill billing/paywall instantly via a Vercel env var change +
  redeploy, without touching app logic. Same pattern could be reused for other risky surfaces
  if one emerges during soft launch, but none is proposed speculatively here.

**Edge Functions:**
- `supabase functions deploy` redeploys from whatever commit is checked out — rolling back is
  re-running the prod deploy step against the previous release tag.

## Open decisions (yours to make)

1. **Soft-launch audience** — who specifically gets the link first, and roughly how many people/families?
2. **Soft-launch duration** — a fixed window (e.g. 1–2 weeks) or exit purely on the criteria above?
3. **Rollback authority** — who is allowed to run `vercel rollback` / approve a revert migration
   during the launch window, in case that's not you?

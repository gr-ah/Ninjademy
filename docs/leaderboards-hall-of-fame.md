# Weekly/Monthly Leaderboards + Hall of Fame

Plan for a global, XP-ranked leaderboard with weekly/monthly/all-time views,
plus a permanent "Hall of Fame" recording the first and every subsequent
student to reach Black Belt in each subject. Committed ahead of
implementation per project convention.

## Context

Ninjademy has no competitive or celebratory cross-user feature today —
progress is entirely private to each student. `docs/PHASE1_STATUS.md`
already has a backlog entry for a global, XP-ranked leaderboard with privacy
guardrails (display names only, parent opt-out), but it was never built.
This extends that spec with weekly/monthly periods and adds a Hall of Fame
for **Black Belt** — the top tier (index 9) of the 10-belt progression system
in `apps/web/lib/belts.ts` (`BELTS`), reached at levels 91–100
(`getBeltIndexForLevel`).

Decisions locked in:
- **Scope: global**, not family-only — ranks all students on the platform,
  matching the existing `PHASE1_STATUS.md` backlog spec.
- **Periods are calendar-aligned** — week resets Monday, month resets on the
  1st (via `date_trunc`), plus an All-Time view.
- **Ships to web and mobile together**, per this repo's usual Phase 1 parity
  convention.

**Why a new `game_sessions.xp_earned` column, not an event log:**
`subject_levels.xp` is a cumulative running total with no per-period
history, and `game_sessions` has no XP/score column at all today. A weekly/
monthly leaderboard needs XP earned *within* a period, which a single
running total can't answer. Rather than introducing full event sourcing, one
integer column on `game_sessions` — incremented per answer, summed with
`date_trunc(period, gs.started_at)` — gives calendar-period totals with a
plain `GROUP BY`. This mirrors the existing convention of bolting a
purpose-scoped column onto the row that's already correctly scoped
(`consecutive_correct` on `subject_levels` in migration 006,
`daily_reminder_opt_in` on `users` in migration 030).

**Why mobile needs no separate backend hook:** `apps/mobile/lib/game-api.ts`
(`submitAnswer`) calls the same `POST /api/sessions/{id}/answer` Next.js
route web uses — mobile has no answer-submission logic of its own. The
Black-Belt-crossing detection and XP increment only need to live in that one
route.

**Why the Hall of Fame table can't be written by regular users:** it's a
permanent, tamper-sensitive record. RLS grants `SELECT` to `authenticated`
(it's a public trophy case) but no `INSERT`/`UPDATE`/`DELETE` policy for
regular roles — only the service-role client (`createAdminClient()`, already
used in the answer route for AI-explanation caching) can write, so a student
can never insert a fake achievement for themselves.

**Why the opt-out needs no new RLS policy:** migration 009's
`"users: parent can update children"` policy
(`USING/WITH CHECK (parent_id = auth.uid())`) already lets a parent update
any column on their own child's row, so `users.leaderboard_opt_out` is
covered by existing policy.

## Database

New migration `supabase/migrations/032_leaderboard_hall_of_fame.sql`:

- `ALTER TABLE game_sessions ADD COLUMN xp_earned integer NOT NULL DEFAULT 0;`
  plus `increment_session_xp(p_session_id, p_xp_delta)` — a plain SQL
  function (not `SECURITY DEFINER`) guarded by `user_id = auth.uid()`,
  granted to `authenticated`, doing an atomic `UPDATE ... SET xp_earned =
  xp_earned + p_xp_delta` to avoid a read-modify-write race.
- `ALTER TABLE users ADD COLUMN leaderboard_opt_out boolean NOT NULL DEFAULT false;`
- New table `black_belt_achievements (id, user_id, subject, achieved_at,
  UNIQUE(user_id, subject))`, RLS enabled, `SELECT` open to `authenticated`,
  no write policy for regular roles (see Context above).
- RPCs — all `SECURITY DEFINER`, `SET search_path = public`, granted to
  `authenticated`, following the `supabase/migrations/010_parent_rpcs.sql`
  convention:
  - `get_leaderboard(p_period text, p_subject text default null)` — top 100
    ranked by `RANK() OVER (ORDER BY xp DESC)`. For `'week'`/`'month'`, sums
    `game_sessions.xp_earned` where `started_at >= date_trunc(period,
    now())`; for `'all'`, sums `subject_levels.xp`. Excludes non-students,
    paused accounts, `leaderboard_opt_out = true`, and zero-XP rows.
    Display name is first-name-only (`split_part(name, ' ', 1)`) — a
    stricter reading of "display names only, no emails or parent info."
  - `get_my_leaderboard_rank(p_period, p_subject)` — same ranked set,
    filtered to `auth.uid()`, so a student outside the top 100 still sees
    their own rank.
  - `get_hall_of_fame(p_subject text)` — `black_belt_achievements` joined to
    `users`, ordered by `achieved_at ASC`, with `is_first boolean`
    (`ROW_NUMBER() = 1`). Respects the same `leaderboard_opt_out` flag as the
    leaderboard for consistency — a parent hiding a child from ranking
    likely wants them hidden from the public hall of fame too. (Flagged as a
    judgment call; trivial to decouple into a separate flag later if product
    wants achievements shown regardless of opt-out.)

## Backend

`apps/web/app/api/sessions/[id]/answer/route.ts` — two additions right after
the existing `upsertSubjectLevel` call, both fired via the already-used
`after()` deferred-execution pattern so neither adds latency to the answer
response:
- If `xpEarned > 0`: call `increment_session_xp` via
  `supabase.rpc(...)`.
- If `getBeltIndexForLevel(newLevel) === 9 && getBeltIndexForLevel(currentLevel) < 9`
  (first crossing into Black Belt): upsert into `black_belt_achievements` via
  `createAdminClient()` with `onConflict: "user_id,subject", ignoreDuplicates:
  true`, then fire a new `sendBlackBeltAchievedPush(userId, subject)`.

The existing replay guard (`if (existing?.answered_at)` early return) already
prevents re-queued/replayed answers from double-firing either addition.

## Shared types

`packages/types/src/index.ts` gains `LeaderboardPeriod` ("week" | "month" |
"all"), `LeaderboardEntry`, `MyLeaderboardRank`, `HallOfFameEntry` — small
interfaces matching the RPC return shapes.

## Web

- New `apps/web/lib/queries/leaderboard.ts` wrapping the three RPCs with
  typed returns, following `lib/queries/subject-levels.ts` conventions.
- `apps/web/app/(kid)/leaderboard/page.tsx` — server component; period tabs
  (This Week / This Month / All-Time) and subject filter as plain
  query-string `<Link>`s (no client JS needed); new `LeaderboardTable` and
  `LeaderboardTabs` components in `apps/web/components/kid/`. Highlights the
  current user's row; if they're outside the top 100 but ranked, shows a
  sticky "Your rank" footer from `get_my_leaderboard_rank`.
- `apps/web/app/(kid)/hall-of-fame/page.tsx` — a separate page, not a
  leaderboard tab (different data shape: chronological-by-subject, not
  ranked-by-XP). Per-subject chronological list via new `HallOfFameList`
  component; the first achiever gets a distinguished "Founder" treatment
  styled with `BELTS[9].hex` and the existing `readableTextOn` helper.
- Two nav links added to `apps/web/app/(kid)/dashboard/page.tsx` (🏆
  Leaderboard, 🥋 Hall of Fame), matching its existing inline-style link
  pattern.
- `apps/web/components/parent/privacy-controls.tsx` — a fourth toggle block
  copying the existing pause-toggle structure (`useTransition`, error state,
  styled button) exactly. Needs a new `updateChildLeaderboardOptOut` action
  in `apps/web/app/(app)/parent/actions.ts` and a
  `setChildLeaderboardOptOut` query helper mirroring `pauseChild`/
  `setChildPaused` — no admin client needed, reuses the existing
  parent-update RLS policy.

## Mobile

- New `apps/mobile/lib/queries/leaderboard.ts`, same shape as web's but
  importing the module-level `supabase` client directly (matching
  `apps/mobile/lib/queries/parent.ts` convention).
- `apps/mobile/app/(app)/leaderboard.tsx` and
  `apps/mobile/app/(app)/hall-of-fame.tsx` — auto-registered by Expo
  Router's file-based routing (no `_layout.tsx` route table edit needed).
  Follow `apps/mobile/app/(app)/index.tsx` conventions (theme hooks,
  loading/error+retry states); `Pressable` tab rows for period/subject
  instead of query-string links.
- Two new header icons in `apps/mobile/app/(app)/_layout.tsx` next to the
  existing Settings icon.
- Copy `readableTextOn` into `apps/mobile/lib/belts.ts` (currently
  web-only) for the Founder card styling.

## Push notification

`apps/web/lib/push.ts` gains `sendBlackBeltAchievedPush`, structurally a
near-copy of the existing `sendLevelUpPush`. Since this creates a second
near-identical push function, extract a shared internal `sendPush(userId,
title, body, data)` core and have both call it, rather than duplicating the
token-fetch/dead-token-cleanup logic a second time.

## Tests

- Unit test for the answer route's new Black-Belt-crossing branch (boundary
  at level 90→91), asserting the upsert fires with `ignoreDuplicates: true`
  and not for lower-level crossings.
- Unit tests for the query-helper mapping from raw RPC rows to typed output
  (`getLeaderboard`, `getMyLeaderboardRank`, `getHallOfFame`).
- New `apps/web/e2e/leaderboard.spec.ts` — seed a test user's
  `subject_levels`/`game_sessions.xp_earned`, load `/leaderboard`, assert
  tabs switch the displayed set and the current user's row is highlighted.
- New `apps/web/e2e/hall-of-fame.spec.ts` — seed a `black_belt_achievements`
  row, assert Founder styling appears only on the first entry.
- New mobile Maestro flow mirroring `dashboard.yaml`'s auth setup, tapping
  the new header icons and asserting each screen renders.

## Verification

- `npx turbo run typecheck` / `npx turbo run lint` clean across web/mobile/
  types.
- Apply the migration locally and hand-craft `game_sessions` rows straddling
  a Monday/month boundary; call `select * from get_leaderboard('week',
  null)` directly in Supabase Studio/psql to confirm calendar (not rolling)
  alignment and correct `RANK()` behavior.
- Manual walkthrough: fast-forward a test account's `subject_levels.level`
  to 90 via the service-role key, answer one more question through the real
  `/play/{subject}` flow to trigger the 90→91 crossing, confirm a
  `black_belt_achievements` row appears and renders on `/hall-of-fame`, and
  confirm the push fires if a push token exists for that account.

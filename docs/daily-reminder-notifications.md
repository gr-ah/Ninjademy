# Daily Reminder: Parent Email + Student Web Banner + Opt-Out

Plan for closing the gap in daily-reminder coverage. Mobile already has a
daily "keep your streak alive" push (`streak-reminder` Edge Function, RPC
`get_streak_reminder_targets`, scheduled `0 17 * * *`) — that covers daily app
notifications for mobile and needs no new work.

What's missing:
1. A **daily email to parents** when their child hasn't practiced yet today
   (broader trigger than the mobile push's "played yesterday but not today"
   streak logic — this fires any day the child simply hasn't played yet).
2. An **in-app banner for web students** with the same "haven't played today"
   nudge. Web has no native push; real browser push would need a new
   `web-push` dependency, VAPID keys, and a service worker — an in-app banner
   was chosen instead to avoid that new infrastructure.
3. A **daily-reminder opt-out**, since neither the existing weekly email nor
   the existing streak push has one today. One shared `users.daily_reminder_opt_in`
   column, checked by both the new email RPC and (newly) the existing streak
   push RPC, so opting out silences all channels at once.

---

## Database migration — `supabase/migrations/030_daily_reminder.sql`

1. `ALTER TABLE users ADD COLUMN daily_reminder_opt_in BOOLEAN NOT NULL DEFAULT true;`
2. New RPC `get_daily_parent_reminder_targets()` (service-role only, same
   lockdown pattern as `get_streak_reminder_targets`: `REVOKE ... FROM PUBLIC,
   anon, authenticated; GRANT ... TO service_role`). Modeled on the
   `users u JOIN users p ON u.parent_id = p.id` self-join from
   `get_weekly_report_data` (migration 010) plus the "not played today"
   `NOT EXISTS` check from `get_streak_reminder_targets` (migration 014):
   ```sql
   SELECT p.email AS parent_email, p.name AS parent_name, u.name AS child_name
   FROM users u
   JOIN users p ON u.parent_id = p.id
   WHERE u.role = 'student'
     AND u.paused = false
     AND p.daily_reminder_opt_in = true
     AND p.email IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM game_sessions gs
       WHERE gs.user_id = u.id AND gs.started_at >= current_date
     )
   ORDER BY p.email, u.name;
   ```
3. `CREATE OR REPLACE FUNCTION get_streak_reminder_targets()` (same signature,
   so no DROP needed) — add `AND u.daily_reminder_opt_in = true` to its WHERE
   clause so the opt-out also silences the existing mobile push.

## New Edge Function — `supabase/functions/daily-reminder/index.ts`

Structurally a smaller copy of `supabase/functions/weekly-report/index.ts`:
fetch targets via the new RPC (same `fetch(.../rest/v1/rpc/..., { Authorization:
Bearer <service role>, apikey })` call), group rows by `parent_email` into a
list of child names (mirrors the `parentMap` grouping already used there),
build a short plain HTML email per parent ("Milo hasn't practiced yet today —
a quick session keeps the streak going!"), send via the same bare
`fetch("https://api.resend.com/emails", ...)` call — reuses `RESEND_API_KEY`
and `FROM_EMAIL`, no new env vars. Returns `{ sent, failed }` like the other
two functions. If a parent's child list is empty (already played), they're
just absent from the RPC result — no special-casing needed.

**Manual step after merge**: like the other two functions, the cron schedule
isn't code — it must be set in Supabase Dashboard → Edge Functions →
Schedules. Suggested `"0 18 * * *"` (18:00 UTC, after the 17:00 mobile push,
end of a typical day). `deploy-dev.yml` already runs `supabase functions
deploy --project-ref ...` for all functions on merge to `dev`, so the function
code itself deploys automatically — only the schedule needs a manual step.

## Web: parent settings opt-out

- `apps/web/app/(app)/parent/actions.ts`: new action `updateReminderOptIn(enabled: boolean)`.
  Unlike the parent-only actions (`updateParentName` etc.), this must work for
  **both** parents and students (the same column/toggle is used by the student
  banner's dismiss link too) — so auth via `getUser()` + `createClient()`,
  update `eq("id", user.id)` on the caller's own row, `revalidatePath` the
  relevant page(s). No role check beyond "must be logged in."
- `apps/web/app/(app)/parent/settings/page.tsx`: add `daily_reminder_opt_in` to
  the existing admin `.select(...)` (alongside `passcode_hash`), pass it into
  a new small client toggle component (same shape as `PasscodeSetup`/
  `ParentSettingsForm` — `"use client"`, local `useState`, `useTransition`,
  calls the server action, shows inline success/error).
- `apps/web/lib/auth.ts`: extend `getProfile()`'s column select to include
  `daily_reminder_opt_in` so the kid dashboard can read the student's own
  preference without a second query.

## Web: student dashboard banner

- `apps/web/lib/queries/sessions.ts`: new `hasPlayedToday(supabase, userId)`
  helper (same file as `getOpenSessions` etc.) — selects `game_sessions` where
  `user_id = userId AND started_at >= <today's UTC midnight> LIMIT 1`, returns
  boolean. Mirrors the same "played today" semantics as the RPC's `current_date` check.
- `apps/web/app/(kid)/dashboard/page.tsx`: fetch `hasPlayedToday` alongside the
  existing `getAllSubjectLevels`/`getOpenSessions` calls. Render a banner right
  after the stat-chips block and before the existing "Resume banner" (so it
  doesn't visually compete with it) when `!hasPlayed && effectiveProfile.daily_reminder_opt_in`.
  Text: "You haven't trained today — jump in!" with a link into the student's
  most-recent/primary subject, plus a small "Don't remind me" action calling
  `updateReminderOptIn(false)` (no separate student settings page exists today,
  so the banner itself is the opt-out surface for students).

## Mobile: settings opt-out toggle

- `apps/mobile/app/(app)/settings.tsx`: add a toggle using React Native's
  built-in `Switch` (no new dependency) below the existing `ThemeToggle`.
  Fetch the current user's `daily_reminder_opt_in` on mount via the existing
  `supabase` client already imported in this file
  (`supabase.from("users").select("daily_reminder_opt_in").eq("id", userId).single()`),
  and update it the same way on toggle — direct client-side Supabase call
  (RLS already permits self-row updates, same as the rest of this screen),
  no new API route needed. User id comes from whatever auth store this screen
  already has access to (e.g. `useAuthStore`).

## Docs

- `docs/PARENT_DASHBOARD.md`: add a row to the stored-procedures table for
  `get_daily_parent_reminder_targets`, and a new "## Daily Reminder" section
  mirroring the existing "## Weekly Email Report" section (Edge Function path,
  schedule, Resend usage, manual Dashboard schedule step).

## Verification

- `npx turbo run typecheck` / `npx turbo run lint` clean across web/mobile/types.
- Full unit suites (web + mobile) still passing; add a test for the new
  `updateReminderOptIn` action following existing action-test patterns in
  `apps/web/__tests__`.
- Live verification: use the service-role key to force a test child's
  `game_sessions` to have nothing today, confirm `get_daily_parent_reminder_targets()`
  returns that child via a direct RPC call, and load `/dashboard` as that
  student to confirm the banner renders; then set `daily_reminder_opt_in =
  false` on the parent and confirm the RPC no longer returns the child.
- After merge, the Edge Function schedule must be manually configured in the
  Supabase Dashboard (same one-time step the other two scheduled functions
  already required).

# Architecture

## Auth flow

Parents sign in via magic link (`signInWithOtp`) or Google/Apple OAuth — both through `AuthPanel` (`components/auth/auth-panel.tsx`), rendered inline on the landing page (`app/page.tsx`); there is no dedicated `/sign-in` route. Students have no email of their own — they sign in with a username + password (`components/auth/student-auth.tsx`), which resolves to a synthetic email (`lib/username.ts`) and calls `signInWithPassword`. The callback at `app/auth/callback/route.ts` exchanges the OAuth/magic-link code for a session stored in cookies. `middleware.ts` reads that session on every request: unauthenticated users hitting a non-public route are sent to `/`; authenticated users hitting `/` are sent to `/dashboard`.

Two Supabase clients exist:
- `lib/supabase.ts` — server-only; reads cookies via `next/headers`
- `lib/supabase-browser.ts` — client-only; used in client components

`lib/auth.ts` exports `getUser()` wrapped in `React.cache()` so layout + page both calling it in the same render results in one round-trip.

Parents can additionally opt into TOTP (authenticator app) MFA from `/parent/settings` — see [MFA (parent TOTP)](#mfa-parent-totp) below. This is enrollment-only: no route currently enforces AAL2, so MFA today hardens the account against a compromised password/email rather than gating sign-in itself.

## Route groups

- `app/(app)/` — parent + admin shell (`parent/`, `admin/`); layout enforces auth via `getUser()` and redirects to `/onboarding` or `/account-disabled` as needed
- `app/(kid)/` — student-facing shell (`dashboard/`, `play/`, `subject/`, `leaderboard/`, `hall-of-fame/`)
- `app/(legal)/` — public legal pages (`about`, `privacy`, `terms`, `refund-policy`)
- `app/api/` — API routes (auth required; return `ApiResponse<T>`)
- `app/auth/callback/` — Supabase magic-link/OAuth callback
- `app/onboarding/`, `app/account-disabled/`, `app/consent/` — standalone flows outside the two authenticated shells

## MFA (parent TOTP)

`components/parent/mfa-setup.tsx` is a self-contained client component (no server-side data fetching) rendered from the "Security" card on `/parent/settings`. It talks to Supabase's MFA API directly via the browser client's `supabase.auth.mfa` namespace — `listFactors()`, `enroll({ factorType: "totp" })`, `challenge()`, `verify()`, `unenroll()` — since factor enrollment is scoped to the caller's own session and Supabase stores factors in its own internal auth schema (no app-side table or migration involved).

Enrollment flow: `enroll()` returns an unverified factor with a QR code (SVG, rendered via `next/image` with `unoptimized`) and a manual-entry secret; the parent confirms with a 6-digit code, which goes through `challenge()` + `verify()`. Cancelling mid-enrollment calls `unenroll()` on the pending factor so retries don't accumulate unverified ones. TOTP enrollment must be turned on for the project in Supabase Dashboard → Authentication → MFA (`Verify Enabled` allows existing factors to authenticate but blocks new enrollment; `Enabled` allows both).

This is opt-in only — no AAL2 step-up is enforced anywhere (`middleware.ts` only checks `getUser()`, not assurance level). Enforcing MFA on sign-in would require a separate step-up gate after the password/magic-link callback and is out of scope for this feature.

## Adaptive question engine

- **Selection** (`lib/questions.ts`): `selectAdaptiveQuestions` fetches questions from a 20/60/20 band across `[level-1, level, level+1]`. Never selects `answer` or `explanation` — only `id, type, prompt, options` reach the client as `ClientQuestion`.
- **Mastery** (`app/api/sessions/[id]/answer/route.ts`): 5 consecutive correct answers at the user's current level → `level += 1`, `consecutive_correct` resets to 0, +25 XP bonus. Any wrong answer resets the streak. `consecutive_correct` is stored in `subject_levels`.
- **Re-queue** (`lib/store/session-store.ts`): incorrect answers are spliced back into the client-side queue at `currentIndex + 3`. The server detects re-submissions via `answered_at` and returns the stored result with `xpEarned: 0`.

## Zustand session store

`lib/store/session-store.ts` — no `persist`; session state is intentionally ephemeral. Exported keys: `activeSession`, `currentQuestion`, `sessionXP`, `sessionAccuracy`, `queue`, `currentIndex`.

## Database schema (Supabase / Postgres)

Key tables: `users`, `subject_levels` (one row per user per subject), `questions`, `game_sessions`, `session_questions`. All tables have RLS enabled — every query runs as the authenticated user. Migrations are in `supabase/migrations/` numbered sequentially.

`subject_levels` has a `consecutive_correct` column (migration 006) used by the mastery system.

## Test layout (`apps/web`)

- Unit tests: `__tests__/lib/` and `__tests__/components/` — Vitest + jsdom + Testing Library
- E2E: `e2e/` — Playwright (Chromium + iPhone 14)
- Vitest alias `@` → repo root; `@ninjademy/types` → `packages/types/src/index.ts`

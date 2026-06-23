# Architecture

## Auth flow

Supabase handles auth (magic link + OAuth). The callback at `app/auth/callback/route.ts` exchanges the code for a session stored in cookies. `middleware.ts` reads that session on every request: unauthenticated users are sent to `/sign-in`; authenticated users hitting `/sign-in` are sent to `/dashboard`.

Two Supabase clients exist:
- `lib/supabase.ts` — server-only; reads cookies via `next/headers`
- `lib/supabase-browser.ts` — client-only; used in client components

`lib/auth.ts` exports `getUser()` wrapped in `React.cache()` so layout + page both calling it in the same render results in one round-trip.

## Route groups

- `app/(auth)/` — unauthenticated routes (`/sign-in`)
- `app/(app)/` — authenticated shell with header; layout enforces auth via `getUser()`
- `app/api/` — API routes (auth required; return `ApiResponse<T>`)
- `app/auth/callback/` — Supabase OAuth callback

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

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Plan

Full roadmap: `KidsOnlineLearning_ProjectPlan.pdf` (repo root). Read it with `pdftotext KidsOnlineLearning_ProjectPlan.pdf -` when planning features or checking phase scope.

Three phases: Phase 1 — Core Platform (web + mobile), Phase 2 — Roblox Integration, Phase 3 — Virtual Merchandise.

## Project Overview

A kids' online learning game platform that gamifies education based on knowledge level. Users progress through levels as they demonstrate mastery of educational content across five subjects: `math`, `reading`, `science`, `writing`, `coding`.

Primary goals:
- speed
- clarity
- dense information hierarchy
- keyboard-first UX

Avoid:
- generic SaaS aesthetics
- oversized spacing
- decorative UI patterns

## Commands

All commands run from the repo root via Turborepo unless noted.

```bash
# Development
npm run dev:web          # web only (port 3000)
npm run dev              # web + mobile

# Testing
npm run test             # all workspaces
cd apps/web && npx vitest run __tests__/lib/questions.test.ts  # single file
cd apps/web && npm run test:watch   # watch mode

# Type checking & lint
npm run typecheck
npm run lint

# E2E (requires dev server running)
cd apps/web && npx playwright test

# Mobile E2E (requires iOS simulator/Android emulator + Java + Maestro CLI)
# Prerequisites (one-time):
#   brew install --cask temurin          # Java 21 LTS — required by Maestro
#   curl -Ls "https://get.maestro.mobile.dev" | bash   # Maestro CLI → ~/.maestro/bin
# Then restart your shell so ~/.maestro/bin is on $PATH.
# Per run: standalone app build on the booted simulator (npx expo run:ios
# --configuration Release --no-bundler) + web dev server on port 3000 (game
# flow calls the web API). Both scripts inject a test session first, so they
# need EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (in apps/web/
# .env.local, not the mobile env), and TEST_USER_EMAIL_MOBILE.
# Don't run Maestro and Playwright concurrently — they share the mobile test
# user and will corrupt each other's game-session state.
cd apps/mobile && npm run test:e2e:auth  # authenticated: dashboard + game flows
cd apps/mobile && npm run test:e2e       # full suite — all 4 flows; runs the
                                         # clearState (signed-out) flows last so
                                         # they can't wipe the injected session

# Build
npm run build
```

## Tech Stack

### Monorepo
- **Turborepo** — task orchestration across apps and packages
- Workspaces: `apps/web`, `apps/mobile`, `packages/types`

### Web (`apps/web`)
- **Next.js 15** with App Router — prefer server components
- **TypeScript** — strict mode, always type API responses
- **Tailwind CSS v4** — `brand.*` is green, `accent.*` is amber; never use default Tailwind blue
- **Supabase** — Postgres + RLS + auth via `@supabase/ssr`
- **Zustand v5** — ephemeral client state for active game sessions only

### Mobile (`apps/mobile`)
- **Expo SDK 52** with **Expo Router** — file-based routing
- **React Native / Zustand / Supabase** — same patterns as web
- **Maestro** — E2E test runner (`e2e/*.yaml`)
  - **Java** (prerequisite): `brew install --cask temurin`
  - **Maestro CLI** (prerequisite): `curl -Ls "https://get.maestro.mobile.dev" | bash` → installs to `~/.maestro/bin`; restart shell after install
  - Run: `npm run test:e2e:auth` (authenticated flows) or `npm run test:e2e` (full suite — injects auth via `e2e/helpers/setup-auth.js`, then runs all 4 flows with the clearState flows last); see the Commands section for per-run prerequisites

### Shared (`packages/types`)
- Core domain types: `User`, `Subject`, `SubjectLevel`, `Question`, `GameSession`
- `ApiResponse<T>` and `PaginatedResponse<T>` — always use for API responses

## Architecture

### Auth flow
Supabase handles auth (magic link + OAuth). The callback at `app/auth/callback/route.ts` exchanges the code for a session stored in cookies. `middleware.ts` reads that session on every request: unauthenticated users are sent to `/sign-in`; authenticated users hitting `/sign-in` are sent to `/dashboard`.

Two Supabase clients exist:
- `lib/supabase.ts` — server-only; reads cookies via `next/headers`
- `lib/supabase-browser.ts` — client-only; used in client components

`lib/auth.ts` exports `getUser()` wrapped in `React.cache()` so layout + page both calling it in the same render results in one round-trip.

### Route groups
- `app/(auth)/` — unauthenticated routes (`/sign-in`)
- `app/(app)/` — authenticated shell with header; layout enforces auth via `getUser()`
- `app/api/` — API routes (auth required; return `ApiResponse<T>`)
- `app/auth/callback/` — Supabase OAuth callback

### Adaptive question engine
- **Selection** (`lib/questions.ts`): `selectAdaptiveQuestions` fetches questions from a 20/60/20 band across `[level-1, level, level+1]`. Never selects `answer` or `explanation` — only `id, type, prompt, options` reach the client as `ClientQuestion`.
- **Mastery** (`app/api/sessions/[id]/answer/route.ts`): 3 consecutive correct answers at the user's current level → `level += 1`, `consecutive_correct` resets to 0, +25 XP bonus. Any wrong answer resets the streak. `consecutive_correct` is stored in `subject_levels`.
- **Re-queue** (`lib/store/session-store.ts`): incorrect answers are spliced back into the client-side queue at `currentIndex + 3`. The server detects re-submissions via `answered_at` and returns the stored result with `xpEarned: 0`.

### Zustand session store
`lib/store/session-store.ts` — no `persist`; session state is intentionally ephemeral. Exported keys: `activeSession`, `currentQuestion`, `sessionXP`, `sessionAccuracy`, `queue`, `currentIndex`.

### Database schema (Supabase / Postgres)
Key tables: `users`, `subject_levels` (one row per user per subject), `questions`, `game_sessions`, `session_questions`. All tables have RLS enabled — every query runs as the authenticated user. Migrations are in `supabase/migrations/` numbered sequentially.

`subject_levels` has a `consecutive_correct` column (migration 006) used by the mastery system.

### Test layout (`apps/web`)
- Unit tests: `__tests__/lib/` and `__tests__/components/` — Vitest + jsdom + Testing Library
- E2E: `e2e/` — Playwright (Chromium + iPhone 14)
- Vitest alias `@` → repo root; `@kol/types` → `packages/types/src/index.ts`

## Logs

- **App logs (Next.js)** — Vercel Dashboard → project → Logs tab; locally prints to the `npm run dev:web` terminal
- **Database / Auth / Edge Function logs** — Supabase Dashboard → project → Logs section (separate views for API, Auth, Postgres, and Edge Functions)
- **Bash command log** — `~/.claude/bash-log.txt` — every Bash tool call Claude makes, with timestamp
- **File writes log** — `~/.claude/writes-log.txt` — every Write/Edit tool call Claude makes, with timestamp
- **File reads log** — `~/.claude/reads-log.txt` — every Read tool call Claude makes, with timestamp

All hook scripts in `hooks/` must include a timestamp in every log entry and write to the appropriate log file above.

## Environment Variables

The actual env var names used in code (`lib/supabase.ts`, `middleware.ts`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (not ANON_KEY)
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY` — weekly report Edge Function; set via Supabase Dashboard → Settings → Edge Functions

## Git Workflow

All changes must go through a PR — never push directly to `main`.

1. Create a branch: `git checkout -b <type>/<short-description>` (e.g. `feat/rate-limiting`, `fix/answer-timing`, `chore/update-deps`)
2. Commit changes on the branch
3. Open a PR with `gh pr create`
4. Merge via `gh pr merge --squash` only after confirming with the user

Branch naming: `feat/`, `fix/`, `chore/`, `docs/`

## Hard Rules

- Never use default Tailwind blue
- Never create files without approval
- Prefer server components
- Always type API responses (use `ApiResponse<T>` from `@kol/types`)
- Never expose `answer` or `explanation` fields to the client — use `ClientQuestion` from `lib/questions.ts`
- Never push directly to `main` — always use a PR branch

- Before every commit: run `npm run test` - test must pass before committing.
- Before starting any task estimated to exceed 25k tokens, ask the user for explicit permission to proceed.

## Preferences

- Prefer concise naming
- Prefer dense layouts
- Prefer composition over inheritance
- Use comments sparingly — only on complex code where the logic is non-obvious

## Anti-Patterns

- Never create generic marketing copy
- Never use placeholder lorem ipsum
- Never introduce new dependencies without approval
- Never refactor unrelated files
- Never use centered hero layouts unless requested

## Success Criteria

Good implementations:
- require minimal explanation
- are easy to scan
- feel predictable
- minimize cognitive load
- are easy to modify later

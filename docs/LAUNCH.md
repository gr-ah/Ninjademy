# Phase 1 — Launch Checklist

Production go-live checklist for the final Phase 1 milestone (`docs/Ninjademy_ProjectPlan.pdf` §3.3, "Phase 1 QA + production launch"). Tracks the work between a green QA baseline and a live web + mobile release.

Legend: ✅ done · 🟡 in progress · ⬜ pending · 👤 needs human (accounts/credentials/decision)

## 1. Quality gate (repeatable, CI-able)

| Check | Command | Status |
|---|---|---|
| Typecheck | `npm run typecheck` | ✅ |
| Lint | `npm run lint` | ✅ |
| Unit tests (130) | `npm run test` | ✅ |
| Web E2E | `cd apps/web && npx playwright test` | ✅ |
| Mobile E2E | `cd apps/mobile && npm run test:e2e` | ✅ |

Optional debt carried from the design-audit milestone:
- ✅ 4 web focus-ring fixes (`session-player` Quit, `resume-banner`, `privacy-controls` dialog, `session-history-table` pagination)
- ✅ Enable `jsx-a11y` lint enforcement in `apps/web/eslint.config.mjs`
- ✅ Web token-consistency sweep — `subject-config.tsx` now uses `subject-*` design tokens instead of raw Tailwind colors

## 2. Web — Vercel deploy

- ✅ Vercel project linked to the repo (`apps/web`, Turborepo root) — confirmed live: `Release → Production` has deployed successfully for v1.0.26–v1.0.30 via `VERCEL_TOKEN_PROD`/`VERCEL_PROJECT_ID_PROD`
- ✅ Production env vars set — prod deploys build and serve correctly, which requires these to be present
- ⬜ Verify `middleware.ts` auth (sign-in/redirect) against the production Supabase project
- ⬜ Confirm OAuth redirect URLs (Google + Apple) include the production domain
- ⬜ Smoke-test prod: sign in → dashboard → play a session → parent dashboard

## 3. Database & functions — Supabase (prod)

- ✅ Production Supabase project provisioned — confirmed via successful `migrate-prod` jobs against `SUPABASE_PROJECT_ID_PROD`
- ✅ `supabase/migrations/` run against prod on every release (`migrate-prod` job, release.yml) — schema tracks dev automatically
- ⬜ Verify RLS enabled on every table (`users`, `subject_levels`, `questions`, `game_sessions`, `session_questions`)
- ⬜ Seed the `questions` table for all five subjects at launch levels
- ✅ Edge Functions `weekly-report`, `streak-reminder` deploy on every release (`deploy-functions-prod` job) — confirm `RESEND_API_KEY` is set in Edge Function settings
- 🟡 Crons: 24h idle-session auto-close is scheduled via migration (`008_idle_session_cron.sql`), so it's live in prod. Weekly-report/streak-reminder scheduling isn't in a migration — unconfirmed whether they're scheduled in prod

_Verified 2026-07-05 via `gh run view <release-run-id> --json jobs` on the v1.0.30 release run — all jobs above show `success`._

## 4. Mobile — EAS build & push (critical path)

- 👤 EAS account + project config; `eas build` profiles for iOS/Android
- 👤 APNs key/cert (iOS) and FCM credentials (Android) wired into Expo push
- ⬜ Production env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_API_URL` → prod web API
- ⬜ Verify push end-to-end on a real build (level-up celebration + daily streak reminder)
- ⬜ Verify `ninjademy://game` deep link opens from a notification
- 👤 App Store / Play Store listings, submit for review

## 5. Observability & ops

- ⬜ Confirm prod logging access: Vercel (app) + Supabase (API/Auth/Postgres/Edge) per CLAUDE.md
- ⬜ Error monitoring on web + mobile
- 👤 Decide rollout (soft launch vs full) and a rollback plan

## 6. Go / No-Go

- ⬜ Quality gate green on the release commit
- ⬜ Web prod smoke-test passed
- ⬜ Mobile release build push + deep link verified
- ⬜ Sign-off recorded; flip `docs/PHASE1_STATUS.md` "Phase 1 QA + production launch" → ✅

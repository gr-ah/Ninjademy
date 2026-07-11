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
- 🟡 `middleware.ts` code-reviewed 2026-07-09: reads Supabase URL/key from env (no hardcoded project), auth check is wrapped in try/catch so a misconfigured env fails open to signed-out rather than 500. Logic is correct at the code level — still needs a live sign-in against the production Supabase project to confirm the env vars themselves are wired correctly (👤 needs prod credentials)
- 🟡 OAuth code-reviewed 2026-07-09: `oauth-buttons.tsx` builds `redirectTo` from `window.location.origin`, so no hardcoded domain to fix in code. Still ⬜: confirm the production domain is in the redirect allow-list in the Supabase Auth dashboard and in the Google/Apple OAuth console configs (👤 needs dashboard access)
- ⬜ Smoke-test prod: sign in → dashboard → play a session → parent dashboard (👤 needs prod credentials)

## 3. Database & functions — Supabase (prod)

- ✅ Production Supabase project provisioned — confirmed via successful `migrate-prod` jobs against `SUPABASE_PROJECT_ID_PROD`
- ✅ `supabase/migrations/` run against prod on every release (`migrate-prod` job, release.yml) — schema tracks dev automatically
- ✅ RLS enabled on every table — `001_initial_schema.sql` runs `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` for all 5 (`users`, `subject_levels`, `questions`, `game_sessions`, `session_questions`) plus owner-scoped policies; `009_parent_dashboard.sql` adds parent-can-read/update-children policies on top. Applies to prod automatically via `migrate-prod`
- ✅ `questions` table seeded for all five subjects — counted directly from `supabase/migrations/*.sql`: math/reading/science/writing/coding each have questions at levels 1–11, minimum 162 questions per level across all subjects (~9,800 rows total)
- ✅ Edge Functions `weekly-report`, `streak-reminder`, **and `daily-reminder`** deploy on every release (`deploy-functions-prod` job runs `supabase functions deploy` with no function filter, so it picks up all three) — confirm `RESEND_API_KEY` is set in Edge Function settings
- 🟡 Crons: 24h idle-session auto-close is scheduled via migration (`008_idle_session_cron.sql`), so it's live in prod. `weekly-report`, `streak-reminder`, and `daily-reminder` are each designed to be scheduled via **Supabase Dashboard → Edge Functions → Schedules** (per the schedule comment at the top of each function's `index.ts`), not a migration — this is intentional, not a gap, but it means it can't be confirmed from the repo. Needs a human check that all three schedules exist in the prod dashboard (👤)

_Verified 2026-07-05 via `gh run view <release-run-id> --json jobs` on the v1.0.30 release run — all jobs above show `success`._

## 4. Mobile — EAS build & push (critical path)

- 👤 EAS account + project config; `eas build` profiles for iOS/Android
- 👤 APNs key/cert (iOS) and FCM credentials (Android) wired into Expo push
- ⬜ Production env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_API_URL` → prod web API
- ⬜ Verify push end-to-end on a real build (level-up celebration + daily streak reminder)
- ⬜ Verify `ninjademy://game` deep link opens from a notification
- 👤 App Store / Play Store listings, submit for review

## 5. Observability & ops

- ⬜ Confirm prod logging access: Vercel (app) + Supabase (API/Auth/Postgres/Edge) per CLAUDE.md (👤 needs dashboard access)
- 🟡 Error monitoring — `@sentry/nextjs` wired into `apps/web` (client/server/edge instrumentation + `global-error.tsx`), fails open (no-op) until `NEXT_PUBLIC_SENTRY_DSN` is set. `NEXT_PUBLIC_SENTRY_DSN` is now set on the **ninjademy-web** Vercel project (Preview + Development environments) pointing at the `ninjademy-dev-javascript-nextjs` Sentry project — live on the next `dev` deploy. Still needed: a separate Sentry project + DSN for **ninjademy-prod** (👤, do not reuse the dev DSN in production), plus optionally `SENTRY_ORG`/`SENTRY_PROJECT`/`SENTRY_AUTH_TOKEN` for source-map upload. Mobile deferred — `apps/mobile` has no error monitoring yet, lower priority while EAS production builds stay disabled
- 🟡 Rollout: **decided 2026-07-09 — soft launch, comms-only** (no invite-code/waitlist gate). Rollback: Vercel instant rollback + additive-only schema means no down-migrations needed. Full plan in `docs/ROLLOUT_PLAN.md`. Still open: audience size/list, launch window duration, rollback authority (👤)

## 6. Go / No-Go

- ⬜ Quality gate green on the release commit
- ⬜ Web prod smoke-test passed
- ⬜ Mobile release build push + deep link verified
- ⬜ Sign-off recorded; flip `docs/PHASE1_STATUS.md` "Phase 1 QA + production launch" → ✅

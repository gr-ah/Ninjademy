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

- 👤 Create/confirm Vercel project linked to the repo (`apps/web`, Turborepo root)
- 👤 Set production env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`
- ⬜ Verify `middleware.ts` auth (sign-in/redirect) against the production Supabase project
- ⬜ Confirm OAuth redirect URLs (Google + Apple) include the production domain
- ⬜ Smoke-test prod: sign in → dashboard → play a session → parent dashboard

## 3. Database & functions — Supabase (prod)

- 👤 Provision/confirm the production Supabase project
- ⬜ Run all `supabase/migrations/` against prod; confirm schema matches dev
- ⬜ Verify RLS enabled on every table (`users`, `subject_levels`, `questions`, `game_sessions`, `session_questions`)
- ⬜ Seed the `questions` table for all five subjects at launch levels
- ⬜ Deploy Edge Functions: `weekly-report`, `streak-reminder`; set `RESEND_API_KEY` in Edge Function settings
- ⬜ Schedule crons: weekly report (Sunday), streak reminder (daily), 24h idle-session auto-close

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

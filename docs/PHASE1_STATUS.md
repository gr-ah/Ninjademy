# Phase 1 — Core Platform Completion

**Timeline:** July – September 2026
**Goal:** Ship a stable, production-ready web and mobile app with a full adaptive game loop, parent dashboard, and telemetry foundation.

---

## Web App (`apps/web`)

### Adaptive Question Engine

The question engine is the core of the learning loop. It runs server-side, queries Supabase for questions matching the player's current `SubjectLevel.level`, and applies a ±1 difficulty band to keep sessions challenging but not frustrating. All responses use the `ApiResponse<Question[]>` wrapper from `packages/types`.

- Route: `GET /api/questions?subject=&level=` — server action, no client fetch
- Difficulty band: serves questions at levels `[current−1, current, current+1]` weighted 20/60/20
- Level-up rule: 3 consecutive correct answers at current level → `level += 1`, `XP += 10`
- XP per correct answer: 10 pts; bonus 25 XP on level-up
- Incorrect answer: question re-enters the session pool with boosted priority (served again within 3 questions)
- Question types in Phase 1: multiple-choice and true-false; drag-drop deferred to Phase 2
- All question selection logic is server-only — never expose answer fields to the client

### Game Session Flow

A `GameSession` is created in Supabase when a player selects a subject and persisted in Zustand for the duration of the session. Each answer is written as a `SessionQuestion` record immediately, making sessions resumable after interruption.

- Session start: `POST /api/sessions` → creates `GameSession` row, loads first question batch (5 questions)
- Answer submit: `PATCH /api/sessions/:id/answer` → writes `SessionQuestion`, returns next question + updated XP
- Session end: triggered when 10 questions answered or player exits; summary card shows XP earned, level delta, accuracy %
- Resume: on login, check for open `GameSession` (`endedAt IS NULL`); prompt player to continue or start fresh
- Idle timeout: sessions older than 24h with no activity are auto-closed server-side via Supabase cron
- Zustand store keys: `activeSession`, `currentQuestion`, `sessionXP`, `sessionAccuracy`

### Parent Dashboard

Protected route at `/dashboard`, accessible only to users with `role=parent`. Surfaces per-child learning progress and session history without exposing raw question content.

- Overview panel: per-child `SubjectLevel` grid — level and XP bar for each of the 4 subjects
- Session history: last 30 days of `GameSession`s, paginated, showing subject, duration, accuracy, XP gained
- Progress chart: weekly accuracy trend per subject (recharts `LineChart`, server-rendered data)
- Weekly report email: Supabase Edge Function + Resend — fires every Sunday, summarises child activity
- Child account management: create child accounts (`role=student`) linked to parent via `parent_id` FK
- Privacy controls: parent can pause a child's account or reset progress for a subject
- All dashboard routes use Next.js server components and `getServerSideSession` — no client-side auth checks

### Design System Compliance

Every component must pass a design system audit before shipping. The design system enforces dense, keyboard-first interfaces.

- Color rule: never use default Tailwind blue; use `brand.*` and `accent.*` tokens exclusively
- Spacing: prefer tight layouts; avoid oversized padding/margin that creates visual noise
- Typography: information hierarchy over decoration — size signals importance, not style
- Keyboard navigation: all interactive elements must be reachable and operable via keyboard; Tab order is logical
- shadcn/ui: extend existing primitives before building new components; composition over custom code
- Responsive: mobile-first but not mobile-only — dashboard is optimised for tablet+ screen widths
- Audit gate: design review sign-off required before any Phase 1 component merges to `main`

---

## Mobile App (`apps/mobile`)

- Feature parity with web game loop: adaptive questions, XP, per-subject level tracking
- Expo Router file-based navigation: `(auth)/`, `(game)/[subject]`, `(progress)/`
- Offline support: cache current question batch (5 Qs) in MMKV; sync answers on reconnect
- Push notifications via Expo Notifications: daily streak reminders, level-up celebrations
- Haptic feedback (Expo Haptics) on correct (light) and incorrect (heavy) answers
- Deep link scheme: `ninjademy://game?subject=math` — used by future Roblox mobile companion
- Shared Zustand store patterns with web; platform-specific storage adapter (MMKV vs localStorage)

---

## Milestones

| Milestone | Owner | Target | Status |
|---|---|---|---|
| Adaptive question engine (web) | Backend | Jul 18 | ✅ Completed |
| Game session flow (web + mobile) | Full-stack | Aug 1 | ✅ Completed |
| Parent dashboard v1 | Web | Aug 15 | ✅ Completed |
| Mobile offline + push notifications | Mobile | Aug 22 | ✅ Completed |
| Design system audit pass | Design | Aug 29 | ✅ Completed |
| Phase 1 QA + production launch | All | Sep 12 | ⬜ Pending |

## Evidence (completed)

- **Adaptive question engine** — `apps/web/lib/questions.ts` (`selectAdaptiveQuestions`, 20/60/20 band), `app/api/sessions/[id]/answer/route.ts` (mastery rule)
- **Game session flow** — web `app/api/sessions/*` + `lib/store/session-store.ts`; mobile parity in `apps/mobile/app/(game)/[subject].tsx`
- **Parent dashboard v1** — `app/(app)/parent/dashboard`, session history, recharts chart (`components/parent/accuracy-chart-inner.tsx`), child management (`parent/children`), privacy controls (`components/parent/privacy-controls.tsx`), Edge Functions `supabase/functions/{weekly-report,streak-reminder}`
- **Mobile offline + push** — PRs #72–75: MMKV question cache + answer sync queue, push token registration + routing, server-side push senders, offline E2E suite
- **Design system audit** — PR #80: canonical `DESIGN.md` (tokens + 8 sections, web + mobile), shared `apps/mobile/lib/theme.ts` palette (de-duped ~50 hardcoded hex), design rules consolidated out of `CLAUDE.md`; verified end-to-end (web Playwright 40/40, mobile Maestro 4/4)
- **Student Level Reset** — `app/api/subject-levels/[subject]/reset/route.ts` (per-belt `targetLevel`, backward-only), `lib/queries/subject-levels.ts` (`resetSubjectLevel`), `components/kid/subject-reset-modal.tsx` + `subject-progress-card.tsx` (per-belt picker + confirmation step on the kid dashboard); web only

---

## Backlog / Future Features

### Leaderboard (Kid Dashboard)

Show kids a ranked list of players sorted by total XP (or per-subject XP), visible from the kid dashboard. Motivates continued play through friendly competition.

- Display: top N players by `SUM(subject_levels.xp)` across all subjects, or per-subject leaderboard tabs
- Privacy: show display names only (no emails or parent info); parent can opt child out
- Data source: aggregate query over `subject_levels` table — already has `user_id`, `subject`, `xp` columns
- Scope: web (`/dashboard`) and mobile (`(app)/index`); read-only, no new writes needed
- RLS note: leaderboard query must use a Supabase RPC or view scoped to non-sensitive columns only

Student Level Reset shipped — see Evidence below. Remaining idea from that spec, not yet built: surfacing the reset event in the parent dashboard session history.

### Educator Role

New `role: "educator"` (alongside `student` | `parent` | `admin` in `packages/types`), modeled similar to `parent` — an educator account owns/manages a roster of student accounts (reusing the `parent_id`-style FK and dashboard patterns from `PARENT_DASHBOARD.md`) rather than being limited to their own children.

- Scope: web only initially — new role value, roster management UI (create/view/manage many student accounts, likely a classroom-sized roster rather than a handful of children), reuse of existing per-child progress views from the parent dashboard
- Billing: educators need a bulk/volume-discounted rate — current billing (`docs/ninjademy-entitlement-model.md`) is a single per-family Paddle subscription with no concept of per-seat or volume pricing; this requires a new Paddle price/tier and entitlement-gate changes to check seat count for educator accounts instead of the single-subscription check
- Open questions: how seats are counted/billed as the roster grows or shrinks, whether an educator's students get the same subject/level caps as student accounts under a parent, and how this interacts with the existing trial model
- Not yet scoped in detail; flagging as a future initiative, not started

### Multi-language support (i18n)

Localize the app UI (web + mobile) into multiple human languages — distinct from the coding-subject multi-language plan (Python/TS/Go/etc. question banks), which is a content concern, not a UI one.

- Scope: all user-facing strings across `apps/web` and `apps/mobile` — kid game UI, parent dashboard, auth/onboarding flows, transactional copy
- Needs a locale-detection + switching strategy (e.g. `next-intl` for web, `expo-localization` for mobile) and a translation-key extraction pass over existing hardcoded strings
- Open question: which languages to prioritize first — likely driven by where the user base concentrates
- Not yet scoped in detail; flagging as a future initiative, not started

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

---

## Backlog / Future Features

### Leaderboard (Kid Dashboard)

Show kids a ranked list of players sorted by total XP (or per-subject XP), visible from the kid dashboard. Motivates continued play through friendly competition.

- Display: top N players by `SUM(subject_levels.xp)` across all subjects, or per-subject leaderboard tabs
- Privacy: show display names only (no emails or parent info); parent can opt child out
- Data source: aggregate query over `subject_levels` table — already has `user_id`, `subject`, `xp` columns
- Scope: web (`/dashboard`) and mobile (`(app)/index`); read-only, no new writes needed
- RLS note: leaderboard query must use a Supabase RPC or view scoped to non-sensitive columns only

### Student Level Reset

Allow students to reset their progress for a subject at a specific belt level — either restarting from the very beginning or replaying a level they are currently on or have already passed.

**Behaviour**
- "Reset level 1" from any level → go back to the very beginning: `level = 1, xp = 0`
- "Reset level N" (current or past level) → restart from the beginning of that level: `level = N, xp = 0`
- Resetting a past level (e.g. reset level 1 while on level 3) resets the entire progression back to that point — a student cannot "replay" a lower level while keeping their current level

**Entry point**
- Per-subject card on the kid dashboard — expand subject card to show individual belt levels, each with a "Reset" action
- Only levels already reached are shown as resettable

**API**
- `POST /api/subject-levels/[subject]/reset` with body `{ targetLevel: number }`
- Sets `level = targetLevel, xp = 0` in `subject_levels`
- Closes any open game session for that subject

**XP on reset**
- Simplest and recommended starting point: always set `xp = 0` on any reset regardless of target level — XP restarts from zero at the chosen belt
- XP floor constants per level (Option B) can be layered on later if the zero-XP display feels wrong after user testing; would require adding a `XP_FLOOR[N]` map to `lib/belts.ts`
- Tracking per-level XP separately from total XP (Option C) is the cleanest long-term model but requires a schema migration (`level_xp` column)

**Other**
- Confirmation step required before resetting (destructive — XP is permanently lost)
- Optionally surface the reset event in the parent dashboard session history
- RLS: scoped to the authenticated user's own row; no admin key needed

# Ninjademy

Adaptive learning game platform for kids. Five subjects, ten belt levels, and a question bank of 10,000+ curriculum-aligned questions that adjust to each child's pace in real time.

## Stack

| Layer | Tech |
|---|---|
| Monorepo | Turborepo + npm workspaces |
| Web | Next.js 15, TypeScript, Supabase SSR |
| Mobile | Expo SDK 52, Expo Router |
| Auth | Supabase Auth (email magic link, Google, Apple OAuth) |
| Database | Supabase (Postgres + RLS) |
| State | Zustand (ephemeral game session only) |
| Shared types | `packages/types` |
| Analytics | Vercel Analytics + Speed Insights |

## Structure

```
apps/
  web/          Next.js app (port 3000)
  mobile/       Expo app
packages/
  types/        Shared TypeScript types (User, Subject, Question, GameSession…)
supabase/
  migrations/   SQL migrations (schema, RLS, adaptive engine, parent dashboard)
scripts/
  generate-questions-ai.mjs   AI batch question generator (Anthropic Batches API)
  generate-questions.mjs      Legacy template-based generator
```

## Getting Started

### Prerequisites

- Node.js 22+
- A [Supabase](https://supabase.com) project (free tier works)

### Setup

```bash
# Install dependencies
npm install

# Configure environment (web)
cp apps/web/.env.local.example apps/web/.env.local
# Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY

# Run migrations in Supabase SQL Editor (in order)
# supabase/migrations/001_initial_schema.sql  ← start here
# ... through 016_questions_10k.sql

# Start dev servers
npm run dev          # web + mobile
npm run dev:web      # web only  → http://localhost:3000
npm run dev:mobile   # mobile only
```

### OAuth setup (Supabase → Authentication → Providers)

- **Google** — Client ID + Secret from [Google Cloud Console](https://console.cloud.google.com)
- **Apple** — credentials from [Apple Developer](https://developer.apple.com)

Add the Supabase callback URL as an authorized redirect URI in each provider:
```
https://<your-project-ref>.supabase.co/auth/v1/callback
```

## Core Concepts

### Subjects

Five subjects, each with independent level tracking per user:

| Subject | Focus |
|---|---|
| Math | Number sense through early algebra (K–G7) |
| Reading | Comprehension, vocabulary, fluency (K–G7) |
| Science | Life, earth, and physical science (K–G7) |
| Writing | Grammar, mechanics, composition (K–G7) |
| Coding | Algorithmic thinking through OOP (K–G7) |

### Belt System

Ten belts × ten levels each = **100 total levels per subject**. Each belt maps to a difficulty tier.

| Levels | Belt |
|---|---|
| 1–10 | White Belt |
| 11–20 | Yellow Belt |
| 21–30 | Orange Belt |
| 31–40 | Green Belt |
| 41–50 | Purple Belt |
| 51–60 | Blue Belt |
| 61–70 | Brown Belt |
| 71–80 | Red Belt |
| 81–90 | Black Stripe Belt |
| 91–100 | Black Belt 1st Dan |

### Adaptive Engine

`selectAdaptiveQuestions` in `apps/web/lib/questions.ts` pulls a 20/60/20 band:

- 20% from tier − 1 (solidify prior mastery)
- 60% from current tier (reinforcement)
- 20% from tier + 1 (preview)

The question bank has **10,226 questions** across all five subjects and ten tiers, generated via the Anthropic Batches API (`scripts/generate-questions-ai.mjs`).

## Commands

```bash
# Development
npm run dev           # web + mobile
npm run dev:web       # web only
npm run dev:mobile    # mobile only

# Quality
npm run lint
npm run typecheck
npm run test          # Vitest unit tests (all workspaces)

# E2E — web (requires dev server running on port 3000)
cd apps/web && npx playwright test

# E2E — mobile (see docs/MOBILE_E2E.md)
cd apps/mobile && npm run test:e2e

# Build
npm run build
```

## Testing

### Unit tests (Vitest)

```bash
npm run test                                              # all workspaces
cd apps/web && npx vitest run __tests__/lib/questions.test.ts   # single file
cd apps/web && npm run test:watch
```

### Web E2E (Playwright)

```bash
cd apps/web && npx playwright test
```

Covers: landing page sections and CTAs, unauthenticated redirects, authenticated dashboard access, game session flow.

### Mobile E2E (Maestro)

See `docs/MOBILE_E2E.md` for full setup. Requires a running dev server and Android emulator or physical device.

```bash
cd apps/mobile && npm run test:e2e        # full suite
cd apps/mobile && npm run test:e2e:auth   # authenticated flows only
```

## Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/web/.env.local` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/web/.env.local` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | `apps/web/.env.local` | Server-side admin access |
| `RESEND_API_KEY` | Supabase Edge Function secrets | Weekly parent report emails |

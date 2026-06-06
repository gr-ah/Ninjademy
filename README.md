# Kids Online Learning

An adaptive learning game platform for kids. Educational content is served based on each player's current knowledge level, with independent level tracking per subject.

## Stack

| Layer | Tech |
|---|---|
| Monorepo | Turborepo + npm workspaces |
| Web | Next.js 15, TypeScript, Tailwind CSS, shadcn/ui |
| Mobile | Expo SDK 52, Expo Router |
| Auth | Supabase Auth (Google + Apple OAuth) |
| Database | Supabase (Postgres) |
| State | Zustand |
| Shared types | `packages/types` |

## Structure

```
apps/
  web/        Next.js app (port 3000)
  mobile/     Expo app (port 8081)
packages/
  types/      Shared TypeScript types
supabase/
  migrations/ SQL migrations
```

## Getting Started

### Prerequisites

- Node.js 20+ (via [Volta](https://volta.sh): `volta install node`)
- A [Supabase](https://supabase.com) project

### Setup

```bash
# Install dependencies
npm install

# Configure environment
cp apps/web/.env.local.example apps/web/.env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# Run the database migration
# Paste supabase/migrations/001_initial_schema.sql into Supabase SQL Editor and run

# Start dev servers
npm run dev          # both apps
npm run dev:web      # web only  → http://localhost:3000
npm run dev:mobile   # mobile only → http://localhost:8081
```

### Supabase OAuth setup

In your Supabase project → **Authentication → Providers**:
- Enable **Google** — add Client ID + Secret from [Google Cloud Console](https://console.cloud.google.com)
- Enable **Apple** — add credentials from [Apple Developer](https://developer.apple.com)

Add this as an authorized redirect URI in your Google OAuth app:
```
https://<your-project-ref>.supabase.co/auth/v1/callback
```

## Core Concepts

- Players start at Level 1 per subject and progress through correct answers
- Subjects: `math`, `reading`, `science`, `writing`, `coding`
- Wrong answers trigger review; correct answers award XP and level up
- All content is served adaptively based on current level

## Coding Subject

The `coding` subject teaches programming fundamentals progressively:

| Level | Focus |
|---|---|
| 1–3 | Sequencing, patterns, and basic logic (drag-and-drop style) |
| 4–6 | Variables, loops, and conditionals (block-based) |
| 7–9 | Functions, scope, and simple algorithms (hybrid block/text) |
| 10+ | Text-based code: Python or JavaScript fundamentals |

Coding levels are tracked independently per user, same as other subjects. XP and level progression follow the same rules: correct answers advance level, incorrect answers queue review.

## Testing

### Unit tests (Vitest)

```bash
npm run test          # run once
npm run test:watch    # watch mode
```

Covers: `OAuthButtons` component, Supabase browser client, shared types.

### E2E tests (Playwright)

```bash
# Install browsers once
npx playwright install chromium

# Run E2E (starts dev server automatically)
npm run test:e2e
```

Covers: unauthenticated redirects, sign-in page content, auth callback error handling, dashboard route protection.

#### Authenticated E2E tests

Two dashboard tests are skipped by default. To enable them, add a test user to `.env.local`:

```
TEST_USER_EMAIL=your-test-user@example.com
TEST_USER_PASSWORD=your-test-password
```

The test user must exist in your Supabase project (Authentication → Users).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start all apps |
| `npm run dev:web` | Start web app only |
| `npm run dev:mobile` | Start mobile app only |
| `npm run build` | Build all apps |
| `npm run typecheck` | TypeScript check across all packages |
| `npm run lint` | Lint all packages |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright E2E tests |

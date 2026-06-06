# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a kids' online learning game platform that gamifies education based on knowledge level. Users progress through levels as they demonstrate mastery of educational content.

Primary goals:
- speed
- clarity
- dense information hierarchy
- keyboard-first UX

Avoid:
- generic SaaS aesthetics
- oversized spacing
- decorative UI patterns

## Tech Stack

### Monorepo
- **Turborepo** — task orchestration across apps and packages
- Workspaces: `apps/web`, `apps/mobile`, `packages/types`

### Web (`apps/web`)
- **Next.js 15** with App Router — prefer server components
- **TypeScript** — strict mode, always type API responses
- **Tailwind CSS v4** — never use default Tailwind blue; use `brand.*` or `accent.*`
- **shadcn/ui** — composable UI primitives
- **NextAuth.js v5** — Google + Apple SSO; parent/child account model
- **Supabase** — Postgres database + auth session storage
- **Zustand** — lightweight client state for active game sessions

### Mobile (`apps/mobile`)
- **Expo (SDK 52)** with **Expo Router** — file-based routing
- **React Native** — shared logic/types with web
- **Zustand** — same store patterns as web
- **Supabase** — same backend as web

### Shared (`packages/types`)
- Core domain types: `User`, `Subject`, `SubjectLevel`, `Question`, `GameSession`
- `ApiResponse<T>` and `PaginatedResponse<T>` wrappers — always use for API responses

## Core Concept

- Players start at a baseline knowledge level and are assessed continuously
- Educational content is served adaptively based on current level
- Correct answers and completed challenges increase level; incorrect answers may trigger review
- Content spans multiple subjects (`math`, `reading`, `science`, `writing`) with independent level tracking per subject

## Environment Variables

Copy `apps/web/.env.local.example` to `apps/web/.env.local` and fill in:
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AUTH_SECRET`, `AUTH_GOOGLE_ID/SECRET`, `AUTH_APPLE_ID/SECRET`

## Hard Rules

- Never use default Tailwind blue
- Never create files without approval
- Prefer server components
- Always type API responses (use `ApiResponse<T>` from `@kol/types`)

**IMPORTANT**

Run the test suite EVERY TIME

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

For design system information check @docs/design-system.md

When crafting new components make sure they aligned with UX design principles @docs/ux-principles.md

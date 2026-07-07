# Legal Pages for Paddle Domain Verification

Terms and Conditions, Privacy Policy, and Refund Policy pages, added so the
site satisfies Paddle's Domain Verification requirement that these be
"clearly accessible via navigation" before Paddle approves the domain for
billing.

## Context

None of these pages existed anywhere in the repo (web or mobile), even though
the billing flow (`apps/web/components/parent/billing-section.tsx` → Paddle
checkout) is already live.

Confirmed business facts, used verbatim in the page content:
- Legal/brand name: **Ninjademy**
- Contact email: **support@ninjademy.ca**
- Governing law: **Canada — British Columbia**
- Refund policy: **7-day money-back guarantee** on subscription charges.
  Paddle.com Market Ltd is the Merchant of Record and actually processes
  refunds/disputes; the policy text sets buyer-facing expectations and
  explains Paddle's role.

This content is boilerplate assembled from those facts and what the codebase
actually does (data collected, existing parental controls, delete-account
routes, etc.) — it is **not legal advice**. Each page has a visible
"Last updated" line and a source comment flagging it for legal review before
relying on it in production.

## Route structure

A `(legal)` route group, following the same pattern already used for `(app)`
and `(kid)` (a route group + shared `layout.tsx` for common chrome):

- `apps/web/app/(legal)/layout.tsx` — public (no auth check), `min-h-screen
  text-fg` wrapper matching `onboarding/page.tsx` / `consent/[token]/page.tsx`
  styling, with a small back-to-home header and a `max-w-2xl` `<main>`.
- `apps/web/app/(legal)/terms/page.tsx` → `/terms`
- `apps/web/app/(legal)/privacy/page.tsx` → `/privacy`
- `apps/web/app/(legal)/refund-policy/page.tsx` → `/refund-policy`

All three are plain server components sharing a local `Section({ title,
children })` helper for the repeated heading/paragraph shape — no
`"use client"`, no typography plugin (none exists in this repo), just the
existing hand-styled scale (`text-lg font-semibold` / `text-sm font-medium` /
`text-sm text-fg-muted`).

**Terms** (`/terms`): Acceptance · Description of Service · Accounts &
Eligibility (parent-owned accounts, children via the existing consent flow) ·
Subscription & Billing (Paddle as Merchant of Record) · Acceptable Use ·
Intellectual Property · Termination (existing `/api/parent/delete-account`,
`/api/student/delete-account`) · Disclaimers/Limitation of Liability ·
Governing Law (BC, Canada) · Changes to Terms · Contact.

**Refund Policy** (`/refund-policy`): 7-Day Money-Back Guarantee · Paddle as
Merchant of Record · How to Request · Non-Refundable Cases (kept minimal — no
additional exclusions were confirmed) · Processing Time ("per Paddle's
standard timelines," no invented number) · Contact.

**Privacy Policy** (`/privacy`): Introduction · Information We Collect
(account email, child birth month/year, gameplay/performance data,
`daily_reminder_opt_in`) · Children's Privacy (parent-controlled accounts via
the consent-token flow, `apps/web/app/consent/[token]/page.tsx`; parental
controls in `apps/web/components/parent/privacy-controls.tsx`) · How We Use
Data · Data Storage (Supabase/Postgres with RLS) · Third-Party Services
(Paddle for billing; Vercel Analytics + Speed Insights per
`apps/web/app/layout.tsx`) · Parental Rights & Controls · Data Retention
(stated at a high level — no explicit retention policy exists in the codebase
to cite) · Contact.

## Middleware

`apps/web/middleware.ts` gates the whole site behind auth except a public
allowlist. Added an exact-match list (not `startsWith`, to avoid
over-matching a path like `/terms-and-something`):

```ts
const PUBLIC_LEGAL_PATHS = ["/terms", "/privacy", "/refund-policy"];
const isPublic =
  pathname === "/" ||
  PUBLIC_STATIC.includes(pathname) ||
  PUBLIC_LEGAL_PATHS.includes(pathname) ||
  PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
```

`apps/web/__tests__/middleware.test.ts` gained a parameterized case asserting
`/terms`, `/privacy`, `/refund-policy` are reachable while signed out.

## Navigation placement

- **Landing page footer** (`apps/web/app/page.tsx`) — links to all three
  pages next to the `© 2025 Ninjademy` line. This is the surface a
  verification crawler hits at the root domain.
- **Billing section** (`apps/web/components/parent/billing-section.tsx`) — a
  small Terms/Refund Policy line under the plan buttons, next to the actual
  purchase action.
- **Parent settings** (`apps/web/app/(app)/parent/settings/page.tsx`) — a
  "Legal" block at the bottom linking to all three, matching the existing
  `<hr>`-separated section pattern.
- Not added to `NavBar.tsx` or the `(kid)` route group — anchor-nav and
  kid-facing screens are the wrong place for legal links.

## Mobile

`apps/mobile/app/(app)/settings.tsx` — new "Legal" section (same
`styles.heading` + row pattern as "Notifications"), between Notifications and
Sign out. Each row calls `WebBrowser.openBrowserAsync` (already a dependency,
same package used for `openAuthSessionAsync` in
`apps/mobile/components/auth/OAuthButton.tsx` — no new package added),
pointed at the web-hosted pages via the existing `EXPO_PUBLIC_API_URL` env
pattern from `apps/mobile/lib/game-api.ts`.

## Files changed

| File | Action |
|---|---|
| `apps/web/app/(legal)/layout.tsx` | created |
| `apps/web/app/(legal)/terms/page.tsx` | created |
| `apps/web/app/(legal)/privacy/page.tsx` | created |
| `apps/web/app/(legal)/refund-policy/page.tsx` | created |
| `apps/web/middleware.ts` | modified — public path allowlist |
| `apps/web/__tests__/middleware.test.ts` | modified — new public-path cases |
| `apps/web/app/page.tsx` | modified — footer links |
| `apps/web/components/parent/billing-section.tsx` | modified — refund-policy/terms link |
| `apps/web/app/(app)/parent/settings/page.tsx` | modified — Legal links block |
| `apps/mobile/app/(app)/settings.tsx` | modified — Legal section |
| `apps/web/e2e/legal-pages.spec.ts` | created — signed-out reachability + footer link checks |

## Verification

- `npm run typecheck` — web clean. Mobile has one pre-existing, unrelated
  failure (`react-native-svg` types not installed in this environment),
  confirmed via `git stash` that it exists on `dev` too.
- `npm run lint` — clean.
- `cd apps/web && npx vitest run` — 264/264 tests passed, including the new
  middleware cases.
- `cd apps/web && npm run test:e2e -- legal-pages landing` — 28/28 passed:
  confirms `/terms`, `/privacy`, `/refund-policy` return 200 and render their
  `<h1>` while signed out, and that the landing footer links resolve to the
  right paths.
- `cd apps/web && npm run test:e2e -- parent-settings-save` — unaffected
  (pre-existing skip behavior for the shared test account, unrelated to this
  change).

**Out of scope / next step for the user:** running Paddle's actual Domain
Verification check once these routes are live in production — Paddle's
crawler needs the real domain, not localhost. Also recommended: a lawyer's
review of the Terms/Privacy/Refund content before relying on it.

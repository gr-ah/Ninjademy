# Age-Gated Sign-Up (COPPA) — Implementation Plan

## Context

Today anyone can self-register via magic link / OAuth with **no name, role, or age
collected** — every signup defaults to `role='student'`, and the `public.users` row is
created by the `handle_new_user` DB trigger (`supabase/migrations/004_seed_levels_on_signup.sql`).
There is no age/DOB field anywhere, no onboarding screen, and no way to know at sign-up
whether a user is a parent or a child. For a K–7 kids' platform this is a compliance gap:
COPPA requires verifiable parental consent before collecting a child's (under-13) data.

This change captures **birth month + year** at sign-up, computes age, and uses it to gate
the flow: adults/teens (13+) self-register and pick parent-vs-learner; under-13s cannot
self-register and are routed to a parent-approval flow that either invites a **new parent
account** or links to an **existing** one via email approval.

### Confirmed decisions
- **Model:** Parent-first — children under 13 cannot self-register.
- **Threshold:** Under 13 (COPPA). 13+ may self-register.
- **Data collected:** Birth **month + year only** (data minimization).
- **Link to existing parent:** Parent **email approval** (magic-link ownership = v1 VPC).
- **Existing users:** Prompt once at next login to capture birth month+year (soft back-fill).
- **13+ role:** Explicit choice at sign-up ("I'm a parent" vs "I'm here to learn").
- **Turn-13 rule (month-only, conservative):** treated as 13+ only the month *after* the
  birth month in the +13 year. `age = curYear - birthYear; if (curMonth <= birthMonth) age--`.
  Born Jun 2012 → still 12 through Jun 2025, becomes 13 in Jul 2025.

---

## Architecture decisions (verified against current code)
- Birth data flows like `name` does today: `signInWithOtp({ options: { data: { birth_month, birth_year, signup_intent } } })` → `auth.users.raw_user_meta_data` → `handle_new_user` copies into `public.users`. Proven for `name` in migration 004.
- `role` stays `default 'student'`; trigger never sets role. Parent intent is applied post-auth by reusing **`upgradeToParent()`** (`apps/web/app/(app)/parent/actions.ts:15`).
- Children stay independent `auth.users` rows linked by `users.parent_id`, created by the existing **`createChildAccount()`** (`apps/web/app/(app)/parent/actions.ts:27`). The consent flow ends by routing the verified parent into that exact existing flow.
- OAuth can't be intercepted pre-account (account exists by `apps/web/app/auth/callback/route.ts`), so it's handled by the mandatory `/onboarding` gate that can retroactively delete an under-13 account.

---

## Phase 1 — Schema, age capture, email-signup gate, role intent

### DB — `supabase/migrations/023_user_birthdate.sql`
```sql
alter table public.users
  add column birth_year  smallint,
  add column birth_month smallint,
  add constraint users_birth_month_chk
    check (birth_month is null or birth_month between 1 and 12),
  add constraint users_birth_year_chk
    check (birth_year is null or birth_year between 1900 and extract(year from now())::int);
```
- Columns **nullable** (existing rows null → back-filled by onboarding gate).
- `create or replace handle_new_user()` to also persist birth fields from
  `raw_user_meta_data` (keep subject_levels seeding + `exception when others` guard; still
  never set role).

### Shared age helper — `apps/web/lib/age.ts` (new)
- `computeAge(birthMonth, birthYear, now?)` and `isMinor(...)` (threshold 13) using the
  conservative turn-13 rule above. Single source reused by client gate, server actions,
  onboarding, middleware.

### Web age gate
- `apps/web/components/auth/age-gate.tsx` (new): neutral month + year selects, **no copy
  nudging toward older ages**. On submit:
  - **≥13:** reveal existing `EmailSignIn`/`OAuthButtons` **plus** an explicit intent choice
    ("I'm a parent setting up my kids" → parent, vs "I'm here to learn" → student default).
  - **<13:** render the consent-capture placeholder (Phase 2 turns it on).
- Modify `apps/web/components/auth/email-sign-in.tsx` to accept + forward
  `options.data = { birth_month, birth_year, signup_intent }`.
- Wire the gate into `apps/web/app/page.tsx` `#sign-in` block (~lines 687–713) so it precedes auth.

### Onboarding gate (defense-in-depth + OAuth + back-fill)
- `apps/web/app/(app)/onboarding/page.tsx` + `onboarding/actions.ts` (new).
- Extend `apps/web/middleware.ts`: when authed, `parent_id` null, `birth_month` null, and
  not on `/onboarding` → redirect to `/onboarding` (children skip — birth attested at
  creation). Reuse the supabase server client middleware already builds.
- Onboarding captures month+year (+intent): ≥13 persist + apply role → `/dashboard`;
  <13 → under-13 OAuth path (Phase 2/Phase 3 conversion).
- Applies the "prompt existing users once" decision automatically (null birth → gate).

### Types + loaders
- `packages/types/src/index.ts`: add `birthMonth?: number; birthYear?: number` to `User`.
- `apps/web/lib/auth.ts`: add `birth_month`/`birth_year` to `UserProfile` + `getProfile`
  select (line ~29). **Migration 023 must land on `dev` before this select ships** (per the
  CI-migration-before-E2E rule) or E2E redirect-loops.
- Capture child birth month+year in `createChildAccount` + `create-child-form.tsx` so
  children also have accurate age records.

---

## Phase 2 — Parental consent + linking (web)

### DB — `supabase/migrations/024_consent_flow.sql`
```sql
create table public.pending_child_signup (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  child_name text not null,
  birth_month smallint not null check (birth_month between 1 and 12),
  birth_year smallint not null,
  parent_email text not null,
  status text not null default 'pending'
    check (status in ('pending','approved','completed','expired')),
  child_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index on public.pending_child_signup(parent_email);

create table public.parental_consent (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.users(id) on delete cascade,
  child_id uuid references public.users(id) on delete set null,
  child_name text not null,
  parent_email text not null,
  method text not null default 'email_magic_link',
  granted_at timestamptz not null default now()
);
alter table public.pending_child_signup enable row level security;
alter table public.parental_consent     enable row level security;
-- No client policies: service-role (admin client) only. RLS-on + no policy = deny all.
```

### Flow
1. **Capture** — `apps/web/components/auth/consent-capture-form.tsx` (rendered by the gate
   for <13): child first name + parent email (birth m/y already known).
2. **Create pending** — `apps/web/app/consent/actions.ts` `createPendingChildSignup(...)`:
   admin-client insert with random token (`crypto.randomUUID()`); invoke consent email.
   Returns success **without revealing** whether the parent email already has an account.
3. **Email** — new edge function `supabase/functions/send-consent-email/index.ts`, cloning
   the Resend `fetch("https://api.resend.com/emails", …)` + env handling from
   `supabase/functions/weekly-report/index.ts`. Link → `/consent/<token>`.
4. **Approval landing** — `apps/web/app/consent/[token]/page.tsx` (server component):
   - Admin-load pending row by token; validate `status='pending'` & not expired.
   - Parent authenticates the **contacted email** via magic link (`signInWithOtp`,
     `shouldCreateUser:true` → creates a **new parent account** if none; otherwise logs into
     the **existing** one). `emailRedirectTo` → `/consent/<token>?verify=1`.
   - `approveConsent(token)`: assert `session.user.email === pending.parent_email` (the
     verification), `upgradeToParent()`, write `parental_consent`, set `status='approved'`.
   - Redirect to `parent/children/new` **prefilled with child name** → finish via existing
     `createChildAccount()` (parent sets child email+password); stamp
     `pending_child_signup.child_id` + `status='completed'`.
- **Idempotency/rollback:** `approveConsent` no-ops if already approved/completed; token
  consumed-state prevents replay; `createChildAccount` already cleans up a dangling auth
  user on failure (`actions.ts:56-63`).

---

## Phase 3 — Mobile parity + OAuth under-13 enforcement
- Age gate in `apps/mobile/components/auth/MagicLinkInput.tsx` (pass `options.data`) +
  a mobile onboarding screen; add `birth_month`/`birth_year` to the profile select in
  `apps/mobile/app/_layout.tsx:107` and to `apps/mobile/lib/store.ts`.
- **OAuth under-13** (both platforms): onboarding computes <13 → collect parent email →
  `createPendingChildSignup` → `admin.auth.admin.deleteUser(currentUser.id)` → sign out →
  "ask a parent" screen. Converts the just-created OAuth account into a pending consent
  request, leaving no child auth account without consent.

---

## Reuse vs new
- **Reused:** `createChildAccount`/`upgradeToParent` + create-child UI
  (`parent/children/new/page.tsx`, `create-child-form.tsx`); Resend edge-function pattern
  (`weekly-report/index.ts`); `handle_new_user` trigger; `signInWithOtp({ options.data })`;
  parent-read RLS + delegate model; admin client (`lib/supabase-admin.ts`).
- **New (minimal):** migrations 023/024, `lib/age.ts`, age-gate + consent-capture +
  intent UI, `/onboarding`, `/consent/[token]` + `consent/actions.ts`, one edge function,
  mobile onboarding.

## Edge cases
- Exactly 13 → allowed (≥13). Missing/invalid birth → client validation + DB CHECK +
  onboarding gate. OAuth → onboarding deletion→consent conversion. Existing null-birth
  users → onboarding prompt once.

## Verification & testing
- **Vitest** (`apps/web/__tests__/`): `lib/age.test.ts` boundary cases (born this month
  +13y, month before/after, future year rejected); consent action tests with mocked admin
  client — token expiry, `approveConsent` replay idempotency, email-mismatch rejection,
  `createChildAccount` rollback. Mirror `__tests__/lib/delegate-server.test.ts` style.
- **Playwright** (`apps/web/e2e/`): ≥13 reaches auth form; <13 shows consent capture and
  creates **no** auth account; onboarding redirect for null-birth user; consent approval
  happy path (captured email link); OAuth under-13 onboarding deletes the account.
- **Manual:** real Resend send; 7-day token expiry; existing-parent vs new-parent magic
  link both reaching prefilled `parent/children/new`; mobile deep-link onboarding.
- Run web E2E via `cd apps/web && npm run test:e2e`. Land each migration on `dev` before
  the dependent `getProfile` select ships.

## Delivery (per repo workflow)
- One PR per phase, branch `feat/age-gated-signup-pN`, target **`dev`**. Squash-merge
  after CI + confirmation. EAS mobile builds stay disabled (Phase 3 ships web-config + JS).
- v1 VPC = magic-link email ownership; flag for legal review before GA.

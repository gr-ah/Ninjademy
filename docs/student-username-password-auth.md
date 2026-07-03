# Student Username+Password Auth (Parents keep Magic Link)

## Context

Today **everyone signs in with an email magic link** (web `email-sign-in.tsx`, mobile
`MagicLinkInput.tsx`) plus Google/Apple OAuth. There is **no password-login UI** and **no
`username` concept**. This breaks down for young students: under-13 kids don't have their
own email, and the COPPA flow (v1.0.24) creates child accounts with an email the parent
must invent.

We want: **parents keep email magic link (+ OAuth)**; **students use username + password**
(under-13 have no email; 13+ may use username **or** email + password). Magic link is
removed for students only. Supabase has no native username identity, so we map a username
to a deterministic **synthetic email** (`<username>@students.ninjademy.internal`) and use
`signInWithPassword` — no pre-auth DB lookup needed. `enable_confirmations=false` in
`supabase/config.toml`, so password sign-up returns a session immediately.

### Confirmed decisions
- **Parents:** unchanged — email magic link + Google/Apple OAuth. OAuth is **parent-only** (never shown to students).
- **Students <13:** username + password, created by a parent. The COPPA consent flow stays; the child just no longer needs an email.
- **Students 13+:** self sign-up with username+password **or** email+password (never magic link). Optional recovery email at sign-up; a dedicated "add recovery email" settings screen is deferred.
- **Password reset:** under-13 → parent via existing `updateChildPassword`; username-only 13+ → support (documented gap).
- **Existing accounts:** grandfathered — they keep working via magic link, no migration.
- **Display name:** for username students, `name` defaults to the username (no separate field).

---

## Design

### A) Username → synthetic email (shared helper, duplicated like `age.ts`)
New `apps/web/lib/username.ts` and `apps/mobile/lib/username.ts` (identical; workspaces can't
cross-import). Also mirror the rule inline in the edge function (like `age.ts` is).
- `SYNTHETIC_EMAIL_DOMAIN = "students.ninjademy.internal"` (ICANN-reserved → non-deliverable).
- `RESERVED_USERNAMES` (admin, parent, support, ninjademy, root, system, student, help…).
- `normalizeUsername(raw)` → trim + lowercase.
- `isValidUsername(u)` → `^[a-z0-9_]{3,20}$`, not reserved.
- `usernameToEmail(u)` → `${normalizeUsername(u)}@${SYNTHETIC_EMAIL_DOMAIN}`.
- `isSyntheticEmail(email)` → endsWith the domain (real-vs-synthetic detection; no extra column).
- `parseLoginIdentifier(input)` → contains `@` ⇒ `{kind:"email", email}`; else `{kind:"username", email: usernameToEmail(input), username}`. Sign-in maps identifier→email deterministically, then `signInWithPassword`.

### B) Migration `025_student_username.sql` (schema first, land before dependent code)
```sql
ALTER TABLE public.users
  ADD COLUMN username text,
  ADD CONSTRAINT users_username_unique UNIQUE (username),
  ADD CONSTRAINT users_username_chk
    CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,20}$');
```
- `username` **nullable** (parents/grandfathered stay NULL; UNIQUE allows many NULLs). Store pre-normalized (lowercase) — avoids a citext extension.
- **Keep `email NOT NULL`, store the synthetic email in it** (lowest risk: `getProfile`/`provisionProfile`, RLS, types, weekly-report join all assume non-null email).
- `CREATE OR REPLACE handle_new_user()` to also persist `username` from `raw_user_meta_data` and fall back `name` → username → email local-part. Keep subject_levels seeding + `EXCEPTION WHEN others` guard.
- `username_available(candidate text)` SECURITY DEFINER SQL function (GRANT EXECUTE to anon, authenticated) for a pre-signup uniqueness probe — the trigger swallows errors so it won't surface a duplicate on `signUp`.
- No new RLS/grants: `007` table grants inherit new columns; `009` parent-SELECT and `001` self-row policies already cover `username`.

### C) Student self sign-up (13+) — `apps/web/components/auth/student-auth.tsx` (new, sign-up/sign-in tabs)
1. Collect identifier (username or email), password (min 8), birth month + year inline.
2. `isMinor` (reuse `lib/age.ts`): **under-13 → create NO account**, route into the consent-capture flow (F).
3. 13+: `parseLoginIdentifier`; for username, pre-check `supabase.rpc("username_available")`; then
   `supabase.auth.signUp({ email, password, options:{ data:{ username?, birth_month, birth_year, name } } })`.
   Confirmations off → session → `/dashboard`. Birth in metadata → `handle_new_user` persists it →
   `needsOnboarding` already false (no onboarding detour). Optional recovery email captured into `data` for the email case.

### D) Student sign-in
Same component's sign-in tab: identifier + password → `parseLoginIdentifier` → `signInWithPassword`.
Friendly mapping of `invalid credentials`.

### E) Landing / auth restructure
- **Web `apps/web/app/page.tsx`** (`#sign-in`): Parent | Student switch. Parent = `<EmailSignIn/>` + `<OAuthButtons/>` (unchanged). Student = `<StudentAuth/>` (no OAuth).
- **Mobile `apps/mobile/app/(auth)/sign-in.tsx`**: Parent | Student segmented control. Parent = `<MagicLinkInput/>` + `<OAuthButton/>`. Student = new `apps/mobile/components/auth/StudentAuthForm.tsx`.
- **Onboarding gate unchanged** (`lib/onboarding.ts`, mobile `_layout.tsx`/`store.ts`): magic-link/OAuth (parents + grandfathered) still pass through it; the student password path captures age inline and bypasses it.

### F) Under-13 via consent
- **`createChildAccount`** (`apps/web/app/(app)/parent/actions.ts`) → `createChildAccount(name, username, password, birthMonth?, birthYear?, consentToken?, recoveryEmail?)`: auth email = `recoveryEmail` (if `@`) else `usernameToEmail(username)`; `admin.createUser({ email, password, email_confirm:true, user_metadata:{ username, name } })`; include `username` in the service-role UPDATE (this UPDATE surfaces `23505` → clean up dangling auth user, return "username taken"). Keep consent linking + `updateChildPassword`.
- **`create-child-form.tsx`**: required **Username** (inline `isValidUsername`) + optional **Recovery email**, keep password + DOB; update copy in `children/new/page.tsx`.
- **Consent capture without a pre-created account (required):** the current `createPendingChildSignup` assumes an authenticated provisional child and calls `deleteUser`. Add an **unauthenticated variant** (records `pending_child_signup` + emails parent, skips delete when no account). Mirror in the mobile `request-child-consent` edge fn (make the JWT/self-signup check optional when no account exists).

### G) Types / loaders
- `apps/web/lib/auth.ts`: add `username` to `UserProfile` + `PROFILE_COLUMNS`; `provisionProfile` leaves it null.
- `packages/types/src/index.ts`: add `username?: string | null` to `User` (and `ChildProfile`).
- `apps/mobile/lib/store.ts` + `apps/mobile/app/_layout.tsx`: add `username` to `ProfileFields`/`applyProfile` and the profile `select`.

### H) Mobile parity
- `apps/mobile/lib/username.ts`; `StudentAuthForm.tsx` (`signUp`/`signInWithPassword`; under-13 → `request-child-consent` no-account variant). Keep `MagicLinkInput` for parents. Deep-link/PKCE (`_layout.tsx` `exchangeCodeForSession`) is only needed for the parent magic-link/OAuth flows; password auth returns a session directly.

---

## Reuse vs new
- **Reused:** `age.ts` (isMinor), `createChildAccount`/`updateChildPassword`, consent tables + `send-consent-email`, `handle_new_user` metadata channel, `EmailSignIn`/`OAuthButtons`/`MagicLinkInput`/`OAuthButton` (parent path), onboarding gate, `provisionProfile`.
- **New:** `lib/username.ts` (web+mobile), migration 025 (+`username_available`), `student-auth.tsx` / `StudentAuthForm.tsx`, Parent/Student split in the two landing surfaces, unauthenticated consent-capture variant, `username` plumbing in types/loaders/create-child.

## Edge cases
- Username collision: pre-check RPC + UNIQUE backstop (self-signup); explicit `23505` handling in `createChildAccount`.
- Reserved/malformed usernames: `isValidUsername` (client) + CHECK (db).
- Grandfathered email accounts: continue via the Parent magic-link box (no set-password migration).
- OAuth parent-only: enforced structurally (rendered only in Parent tab).
- `config.toml`: no change (password signup + confirmations-off already yield a session).

## Phased rollout (one PR per phase, target `dev`)
0. **Shared/DB-independent:** `lib/username.ts` (web+mobile) + `packages/types` `username?` + unit tests.
1. **Schema:** migration 025 (+`handle_new_user`, `username_available`). Merge to `dev` and let it apply before Phase 2 (migration-before-dependent-code rule).
2. **Web:** `auth.ts` loader; `student-auth.tsx`; `page.tsx` Parent/Student split; `createChildAccount` + `create-child-form` + `children/new` copy; unauthenticated consent-capture variant.
3. **Mobile:** `store.ts`/`_layout.tsx` select; `sign-in.tsx` split; `StudentAuthForm.tsx`; edge-fn no-account variant.
4. **Tests + E2E.**

## Verification
- **Unit** (web vitest + mobile): `normalizeUsername`/`isValidUsername` (charset, length, reserved), `parseLoginIdentifier` (email vs username), `usernameToEmail`/`isSyntheticEmail` round-trip.
- **Web Playwright** (`apps/web/e2e`): 13+ student signup (username→synthetic email) reaches dashboard; student signin; under-13 signup → consent capture, **no account created**; parent magic link still works; parent creates child with a username. Back-fill/grandfather still green.
- **Mobile Maestro** (`apps/mobile/e2e`): student signup/signin flows; simulator only (**EAS device builds disabled** per CLAUDE.md); honor `SIMULATOR_UDID`.
- Run web E2E via `cd apps/web && npm run test:e2e`; land migration 025 on `dev` before the `username` select ships.

## Delivery
- One PR per phase against `dev`; squash-merge after CI + confirmation. `dev → main` release when ready.
- Needs no `config.toml` change; the synthetic child domain is non-deliverable (weekly-report only emails parents).

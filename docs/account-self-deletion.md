# Parent & Student Account Self-Deletion

Plan for letting a parent delete their own account (gated on zero children
currently linked), and separately letting an over-13 student with no parent
link delete their own account too.

## Context

Parents currently have no way to delete their own account — only children
(`removeChild` in `apps/web/app/(app)/parent/actions.ts`). This adds that,
with the required guard: a parent can't delete themselves while any children
are still linked to them (`users.parent_id = parent.id`).

**Interpretation of "kids deleted first":** the guard checks that the parent
has **zero children currently linked** (`getChildren(...).length === 0`).
This is satisfied whether a child was hard-deleted or soft-unlinked via the
existing `removeChild(childId, hard)` action — both clear the parent
relationship. Unlinked is treated as equally acceptable to deleted for this
gate, since either way the parent has no dependents left.

**Why the app-level check is needed (not just a DB constraint):**
`users.parent_id` is `ON DELETE SET NULL` (migration 009) — deleting a
parent's `auth.users` row today would silently orphan any remaining children
(`parent_id` → null) rather than blocking. There's no DB-level RESTRICT to
lean on, so the check has to happen in application code before calling
`admin.auth.admin.deleteUser`.

**Cascade behavior once the guard passes** (all pre-existing schema, not
changed by this work): deleting the parent's `auth.users` row cleanly
cascades to their own `subject_levels`, `game_sessions` (→
`session_questions`), and `push_tokens` — same mechanism `removeChild(id,
true)` already relies on. One side effect worth noting in a code comment:
`parental_consent.parent_id` is also `ON DELETE CASCADE` (migration 024), so
any consent audit records tied to this parent get deleted too. That's
existing schema behavior, not a new decision — just flagging it since
`parental_consent` is described elsewhere as an audit trail.

## Web

- **`apps/web/app/(app)/parent/actions.ts`** — new `deleteParentAccount()`:
  auth via `getProfile()` (must be `role === "parent"`), reuse
  `getChildren(supabase, profile.id)` from `apps/web/lib/queries/users.ts`
  (same helper `removeChild`'s ownership checks are built on) — if
  non-empty, return `{ error: "Remove all children before deleting your
  account (N remaining)." }`. Otherwise `createAdminClient().auth.admin.deleteUser(profile.id)`,
  mirroring `removeChild`'s hard-delete branch exactly. No `redirect()` inside
  the action (the caller's own session is now invalid) — the client signs out
  and navigates after a successful response.
- **New component** `apps/web/components/parent/delete-account-section.tsx`:
  `"use client"`, two-step reveal confirmation matching the existing pattern
  in `apps/web/components/parent/edit-child-form.tsx` (click "Delete my
  account" → reveals a warning + Confirm/Cancel), surfaces the "remove
  children first" error inline. On confirm+success: `supabase.auth.signOut()`
  then `router.push("/")`.
- **`apps/web/app/(app)/parent/settings/page.tsx`** — add
  `<DeleteAccountSection />` as the last section, same `<hr/>`-separated
  layout already used for `ReminderOptInToggle`/`PasscodeSetup`.
- **New mobile-accessible API route** `apps/web/app/api/parent/delete-account/route.ts`
  — same shape as `apps/web/app/api/parent/pause-child/route.ts`
  (`authRequest(req)` for `{ userId, supabase }`, no body needed). Checks the
  caller's own role (`supabase.from("users").select("role").eq("id",
  userId).single()`), then the same zero-children guard and
  `admin.auth.admin.deleteUser(userId)`. Returns `ApiResponse<{ ok: true }>`.

## Mobile

- **`apps/mobile/app/(app)/settings.tsx`** — new parent-only section gated on
  `useAuthStore((s) => s.roleResolved && s.user?.role === "parent")` (role
  defaults to `"student"` until `roleResolved`, per `lib/store.ts`). Uses
  `Alert.alert` with a destructive-style confirm button (the idiomatic RN
  pattern, rather than inventing a custom two-step reveal like web's). Calls
  the new `/api/parent/delete-account` route via the same `apiFetch` pattern
  already used in `apps/mobile/lib/game-api.ts`, then `supabase.auth.signOut()`
  on success — the existing root-layout auth-state listener already redirects
  away on sign-out, no manual navigation needed.

## Web — student self-deletion (extension)

A student can delete their own account only if **both**: they have no
`parent_id` linked, and they're 13 or older per `isMinor()`
(`apps/web/lib/age.ts`) — under-13 accounts always go through a parent, and a
linked account should be removed via the parent's existing `removeChild`
flow, not self-service. Missing/unset birth month or year fails closed
(treated as ineligible — can't confirm age, so no self-delete).

- **`apps/web/app/(kid)/actions.ts`** — new `deleteStudentAccount()`, next to
  the existing `updateStudentReminderOptIn`. Unlike that action, this is
  **not** delegate-aware — it only operates on the real authenticated user via
  `getUser()`, never the delegate-cookie child. Self-deletion in a parent's
  preview/delegate session is out of scope; that's what `removeChild` is for.
  Checks (in order): role is `student`; `parent_id IS NULL` (else "linked to a
  parent — ask them to remove the link first"); `!isMinor(birth_month,
  birth_year)` (else "must be 13 or older"). Then the same
  `admin.auth.admin.deleteUser(user.id)` call.
- **New component** `apps/web/components/kid/delete-account-button.tsx` —
  same two-step confirm shape as the parent's `DeleteAccountSection`, rendered
  only when the server-computed `eligible` prop is true.
- **`apps/web/app/(kid)/dashboard/page.tsx`** — compute eligibility from
  `effectiveProfile` (`role`, `parent_id`, `birth_month`, `birth_year`) and
  render the button in the "Bottom actions" block, gated on `!delegateChildId`
  (never shown in a parent's preview session, same reasoning as above).
- **New mobile-accessible API route**
  `apps/web/app/api/student/delete-account/route.ts` — same shape as
  `/api/parent/delete-account`, same three checks, for mobile.

## Mobile — student self-deletion (extension)

- **`apps/mobile/app/(app)/settings.tsx`** — a second, student-eligible
  "Delete account" section alongside the existing parent-only one, computed
  from `useAuthStore`'s `user.role`/`parentId`/`birthMonth`/`birthYear` and
  mobile's own `isMinor()` (`apps/mobile/lib/age.ts`). Same `Alert.alert`
  destructive-confirm pattern, calling the new `/api/student/delete-account`
  route.

## Tests

- `apps/web/__tests__/actions/parent-actions.test.ts` (existing file, reuse
  its `chain()`/`makeRegularClient()`/`makeAdminClient()` mocks) — add cases
  for `deleteParentAccount`: unauthorized (no profile / not a parent role),
  blocked with children remaining (assert the count appears in the error),
  and success calling `admin.auth.admin.deleteUser`.
- New `apps/web/__tests__/actions/kid-actions.test.ts` for
  `deleteStudentAccount`: unauthorized (no user / not a student role),
  blocked when `parent_id` is set, blocked when under 13 (and when birth
  month/year are missing), success calling `admin.auth.admin.deleteUser`.

## Verification

- `npx turbo run typecheck` / `npx turbo run lint` clean.
- Web + mobile unit suites passing, including the new test cases.
- Live check against the shared dev DB (same approach used earlier this
  session): create a throwaway parent+child pair via service role, confirm
  the action/route rejects deletion while the child is linked, unlink/delete
  the child, confirm deletion then succeeds and the parent's `auth.users` row
  and dependent rows are gone.

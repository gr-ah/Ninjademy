# Educator Dashboard

## Context

Ninjademy has a mature parent dashboard (`apps/web/app/(app)/parent/`) where a `role=parent` account creates and manages child accounts via a self-referencing `users.parent_id` FK. There is no equivalent for schools: `docs/PHASE1_STATUS.md` has a backlog entry ("Educator Role") explicitly flagging this as wanted but "not yet scoped in detail." The user wants that gap filled: educators should be able to onboard a school, create classes, bulk-add students, and white-label the dashboard (school name, logo, accent color) per school.

This is structurally different from the parent model: a school can have multiple co-teachers, and a class has a roster (many-to-many), so every ownership check becomes a **two-hop join** (student → class → school_staff → auth.uid()) instead of parent's single-hop `parent_id = auth.uid()`. That's new to this codebase — every existing RLS policy here is single-hop — so it's the main source of implementation risk, alongside the RPC changes needed for staff to read student progress data.

Confirmed with user:
- **Data model**: each educator account belongs to exactly one school; a school has multiple educator "staff" (owner/teacher); a school has multiple classes, each with a student roster. Classes are administrative/roster groupings only — they do not scope subject access. Every student retains access to all five subjects (`math`, `reading`, `science`, `writing`, `coding`) regardless of which class they're rostered in, same as students under a parent today.
- **White-label**: school name + class name + logo upload + accent color, scoped only to the educator route group (not global).
- **Bulk add**: both CSV upload and manual paste, both partial-failure tolerant (one bad row doesn't fail the batch).
- **Billing**: explicitly deferred — students under a school get today's default free/trial treatment; no seat billing in this pass.
- **Scope**: web only (`apps/web`), matching the existing backlog note.

## Database Schema

New migrations starting at `060` (last is `059_hints_disabled.sql`), one concern per file, following the repo's convention (e.g. `009`, `024`, `048`):

- **`060_educator_role.sql`** — `ALTER TYPE user_role ADD VALUE 'educator';` (must be its own migration — Postgres forbids using a new enum value in the same transaction it's added in).
- **`061_schools.sql`** — `schools` (id, name, logo_url, accent_color, created_by, created_at) and `school_staff` (user_id **primary key** — one row per user, enforcing exactly one school per educator account — school_id FK, staff_role `'owner'|'teacher'`, invited_by, created_at; index on `school_id` for the reverse lookup). RLS: staff can `SELECT` their school; only `owner` can `UPDATE` branding; `school_staff` writes are service-role only (cross-user side effects, same posture as `pending_child_signup`).
- **`062_classes.sql`** — `classes` (id, school_id FK, name, created_by, created_at) and `class_students` (class_id, student_id, added_at; PK on both — a class is a roster/admin grouping only, not a subject scope, so a student's five subjects stay fully accessible regardless of class membership). RLS: any staff of a class's school can read/create/update classes; `class_students` reads are staff-scoped via a join through `classes`; writes (roster add/remove) are service-role only.
- **`063_educator_student_access.sql`** — two-hop RLS policies granting staff `SELECT` on `users`, `subject_levels`, `game_sessions` for students in one of their classes (pattern: `EXISTS (class_students cs JOIN classes c JOIN school_staff ss WHERE cs.student_id = <table>.user_id AND ss.user_id = auth.uid())`). No UPDATE policy on `users` — mutations go through `createAdminClient()`, same as parent's `pauseChild`/`removeChild`.
- **`064_educator_rpcs.sql`** — widen the existing `SECURITY DEFINER` progress RPCs (`get_child_session_history`, `get_child_daily_accuracy`, `get_child_weekly_accuracy`, reset-history RPC) with an `OR EXISTS (<two-hop staff check>)` alongside their current `parent_id = auth.uid()` check, via `CREATE OR REPLACE FUNCTION` (matches how `031`/`036`/`054`/`055` already evolved these). Factor the two-hop check into one shared `is_authorized_for_student(student_id, actor_id)` SQL helper used by all of them. **Highest regression risk in this plan** — these RPCs back the existing parent dashboard; run the full parent e2e suite after this migration.
- **`065_pending_school_staff_invite.sql`** — modeled directly on `pending_child_signup` (`024_consent_flow.sql`): `token`, `school_id`, `email`, `staff_role`, `invited_by`, `status`, `expires_at`. RLS enabled, no policies (service-role + edge function only).
- **`066_school_logos_storage.sql`** — new `school-logos` Storage bucket (public read, path-scoped `{school_id}/...`), write policy restricted to that school's `owner` staff. No Storage usage exists anywhere in the repo today — this is genuinely new ground; verify RLS syntax against the current Supabase CLI version at implementation time.

## Types (`packages/types/src/index.ts`)

- `User.role` and `AdminUserRow.role` widen from 3-way to `"student" | "parent" | "admin" | "educator"`.
- New: `School`, `SchoolStaffRole`, `SchoolStaffMember`, `SchoolClass`, `StudentRosterRow`, `BulkImportResultRow` (per-row `status: "success"|"error"`, generated `username`/`temporaryPassword` on success).
- **Ripple audit** — every existing `role === "parent"` / `role !== "parent"` check needs a decision on educator behavior. Known sites to check: `apps/web/lib/delegate.ts` (educators get no delegate/"play as" mode — add a distinct branch, don't fold into parent's), `apps/web/components/admin/admin-users-split-view.tsx` (admin's user list renders parent-shaped UI for `role=parent`; needs an educator branch so it doesn't render broken UI for educator rows), `apps/web/app/(app)/admin/actions.ts`. Recommend converting the highest-traffic checks to `switch (role)` with an exhaustiveness default so a future role addition fails at compile time instead of silently falling through.

## Route Tree — `apps/web/app/(app)/educator/`

Mirrors `parent/`'s shape (`layout.tsx`, `actions.ts`, per-feature subfolders):

```
educator/
  layout.tsx          # role gate; two empty states unlike parent/admin:
                       #  (a) role !== "educator" → EducatorRoleGateBanner ("create a school" self-serve CTA)
                       #  (b) role === "educator" but no school_staff row → redirect to onboarding/
  actions.ts
  onboarding/page.tsx  # "create your school" form; passive note for invited co-teachers to check email
  dashboard/page.tsx   # school overview: class list, student counts
  classes/new/page.tsx
  classes/[classId]/page.tsx   # roster table + add-students entry point
  roster/add/page.tsx          # bulk add: CSV upload + paste, shared parser
  students/[studentId]/page.tsx # reused progress view (subject grid, accuracy chart, session history)
  staff/page.tsx        # co-teacher list, invite form, pending invites (owner-only actions gated in-page)
  settings/page.tsx     # branding: name, logo, accent color (owner-only)
```

Plus a signed-out-reachable invite acceptance page outside `(app)`, modeled on `app/consent/[token]/page.tsx`: **`app/educator-invite/[token]/page.tsx`** — add `/educator-invite` to `middleware.ts`'s `PUBLIC_PREFIXES`.

## Server Actions — `apps/web/app/(app)/educator/actions.ts`

Mirrors `parent/actions.ts`'s shape (auth check → membership check via new `lib/queries/schools.ts` → admin-client mutation where cross-user → `revalidatePath`):

- School: `createSchoolAndUpgrade(name)`, `updateSchoolBranding(schoolId, name, accentColor)`, `uploadSchoolLogo(schoolId, formData)`
- Classes: `createClass(name)`, `renameClass`, `deleteClass` (cascades `class_students`, doesn't touch student accounts)
- Roster: `createStudentAccount(classId, name, recoveryEmail?)` — same auth-user-creation + rollback pattern as `createChildAccount`, but auto-generates username/password and inserts into `class_students` instead of setting `parent_id`. `bulkCreateStudents(classId, rows)` loops this sequentially, never throws, always returns one `BulkImportResultRow` per input row. `removeStudentFromClass` (soft unlink), `deleteStudentAccount` (hard delete, mirrors `removeChild(hard=true)`).
- Per-student controls, same shape as parent's: `pauseStudent`, `resetStudentSubjectProgress`, `resetStudentSessionHistory`, `updateStudentLeaderboardOptOut`, `updateStudentHintsDisabled`, `updateStudentName`, `resetStudentPassword` (generates + returns a new temp password — no email reset flow exists for students).
- Staff: `inviteStaffMember` (inserts `pending_school_staff_invite`, invokes a new edge function `send-school-invite-email` modeled on `send-consent-email`), `acceptStaffInvite(token)` (must reject if the accepting user is already staff at a different school — the `school_staff.user_id` PK enforces one school per educator, so this is a friendly pre-check, not just a DB error path), `revokeStaffInvite`, `removeStaffMember` (blocks removing the last `owner`, mirrors `deleteParentAccount`'s "must have zero children" guard).

New `lib/queries/schools.ts` (parallel to `lib/queries/users.ts`): `verifyStudentAccess(supabase, studentId, staffUserId)` — the two-hop version of `verifyChildOwnership`, plus `getStaffSchool`, `getStaffRole`, `getClassesForSchool`, `getRosterForClass`, `verifyClassOwnership`.

## Bulk Import

Hand-rolled parser (`apps/web/lib/csv.ts`) rather than a new dependency (CLAUDE.md requires approval for new deps, and the format is simple enough not to need one): `name,recovery_email` per line, optional header row, comma-split, trim, skip blanks. **Explicitly does not** handle quoted/embedded-comma fields — state that limitation in the UI copy next to the upload control, and treat the manual-paste textarea (using the *same* parser) as the escape hatch. Both the CSV-upload and paste-textarea UI feed one shared `parseStudentCsv()` → preview table → confirm → `bulkCreateStudents`.

Username auto-generation is new (`generateUsernameCandidate` in `lib/username.ts`): slugify the name, retry with a numeric suffix on `23505` collision. Temp passwords are randomly generated server-side. No forced-password-reset-on-first-login exists anywhere in the repo today — building one is out of scope; instead the results table shows username + temp password once (never persisted/re-fetchable after that render), with a client-side "download credentials as CSV" export (`Blob` + `<a download>`, no dependency) so an educator isn't copy-pasting 25 rows by hand. Losing a password later means `resetStudentPassword`.

## Branding / White-Label

- Logo: uploaded via the new `school-logos` Storage bucket; `uploadSchoolLogo` action takes `FormData` (Next 15 server actions support `File`/`FormData` payloads natively — this repo has no prior file-upload precedent, so prototype this path early).
- Accent color: **do not** touch the global `.dark`/`.light` classes or `theme` Zustand store. Instead set an inline `style` override (`--color-brand-400`, `--color-brand-600`, etc. — audit `globals.css` + `ParentNav`/`AdminNav` to find the exact small set of tokens actually driving buttons/active-nav-state) on `educator/layout.tsx`'s own wrapper `<div>`. Because Tailwind v4 utility classes resolve through those CSS custom properties at paint time, this cascades to every descendant with zero component-level changes and stays scoped to the educator route group only. Do not attempt a full 9-shade ramp (no color-math library allowed) — override just the couple of shades in active use.
- School name + logo render in a header row inside the educator layout (not the shared top-level `AppLayout` header, which is common to every role and must stay unbranded). Class name appears as page `<h1>`s on class/roster pages.

## Component Plan

Reuse as-is (presentational, no action imports — confirmed for `privacy-controls.tsx`'s siblings by pattern): `subject-level-grid.tsx`, `accuracy-chart(-inner).tsx`, `session-history-table.tsx`, `achievement-banner.tsx`, `week-summary-strip.tsx`.

`privacy-controls.tsx` **is** tightly coupled — it imports 5 parent actions directly (confirmed by reading it). Refactor it to accept the 5 mutation functions as props instead of cloning: it's ~230 lines of identical dialog/toggle logic between parent and educator, and the prop-injection diff is small and mechanical relative to duplicating that body.

`create-child-form.tsx` and `edit-child-form.tsx` get **cloned**, not prop-injected, into `components/educator/single-add-student-form.tsx` / `edit-student-form.tsx` — their field sets genuinely differ (no password field, no consent token, no birth date; different post-submit "here are the generated credentials" UI), so prop-injection would leave more dead conditional code than a clean small clone. `switch-to-child-button.tsx` has no educator equivalent (no delegate/"play as" mode in scope). `child-selector.tsx` isn't reused either — educator UX is class-first (roster table, drill into a student), a different IA than parent's flat child dropdown.

New: `components/educator/` gets `bulk-add-roster-form.tsx`, `bulk-import-results-table.tsx`, `logo-upload.tsx`, `branding-form.tsx`, `staff-list.tsx` + `invite-staff-form.tsx`, `educator-role-gate-banner.tsx` (modeled on `role-gate-banner.tsx`), `educator-nav.tsx` (modeled directly on `ParentNav`/`AdminNav` — same `usePathname()` + `aria-current` + focus-ring pattern).

## Verification

- **Unit (Vitest)**: `__tests__/actions/educator-actions.test.ts` mirroring `parent-actions.test.ts`'s mock-chain conventions — cover role transition on school creation, auth-user rollback on failure, and critically that `bulkCreateStudents` never aborts the batch on one bad row (assert result-array length always equals input length). `__tests__/lib/csv.test.ts` for the parser, including a test that documents the embedded-comma limitation as expected behavior. `__tests__/lib/queries/schools.test.ts` for the two-hop `verifyStudentAccess` logic.
- **E2E (Playwright)**: extend `e2e/global-setup.ts` with an educator auth-state fixture (same pattern as `AUTH_STATE_FILE_PARENT`). New specs: `educator-dashboard.spec.ts` (school/class/single-student creation), `educator-bulk-import.spec.ts` (paste-path bulk add, seed one duplicate-username row to assert partial-failure UI), `educator-invite.spec.ts` (invite + accept a co-teacher — check how `consent.spec.ts` reads its token without real email delivery, reuse that approach), `educator-branding.spec.ts` (upload a logo, set accent color, assert the CSS var is present in `/educator/*` and **absent** from `/dashboard`/`/parent/dashboard` in the same context — this directly regression-proofs the "scoped, not global" requirement).
- **Regression**: run `e2e/parent-dashboard.spec.ts`, `parent-settings-save.spec.ts`, `parent-mfa.spec.ts`, `parent-passcode.spec.ts` after the `064` RPC-widening migration, since it modifies functions the parent dashboard depends on today.
- `npm run typecheck` and `npm run lint` across new/changed files, paying attention to the role-union ripple sites called out above.

## Critical Files

- `supabase/migrations/009_parent_dashboard.sql` — single-hop RLS pattern being extended to two-hop
- `apps/web/app/(app)/parent/actions.ts` — template for `educator/actions.ts`, esp. `createChildAccount`'s rollback pattern
- `apps/web/lib/queries/users.ts` — template for new `lib/queries/schools.ts`
- `packages/types/src/index.ts` — role union + new types
- `apps/web/lib/auth.ts` — `getProfile()`/`UserProfile` that all role-gate logic depends on
- `apps/web/app/globals.css` — CSS-custom-property tokens the scoped branding override must target precisely
- `supabase/migrations/024_consent_flow.sql` + `apps/web/app/consent/[token]/page.tsx` — template for the staff-invite table and acceptance page

## Implementation Status

Implemented on branch `feat/educator-dashboard` per this plan, with two corrections made during implementation:

- **Data model refinement**: `schools.created_by` and `classes.created_by` were switched from `ON DELETE RESTRICT` to nullable + `ON DELETE SET NULL` — the original RESTRICT would have permanently blocked an admin from deleting any educator who had ever created a school or class.
- **`createSchoolAndUpgrade` guard fix**: checks actual `school_staff` membership via `getStaffSchool` rather than `profile.role === "educator"` — an educator removed as the last staff member of their school (role still `"educator"`, no school) must be able to start a new one.

Verified: `npm run typecheck` and `npm run lint` clean across all three workspaces; `apps/web` unit suite passing (435 tests, including new coverage for educator actions, CSV parsing, username generation, and the two-hop query helpers); production build succeeds with all routes compiling. E2E specs were written (`e2e/educator-*.spec.ts`) but not executed — this environment had no live Supabase credentials or network access; they run in CI once migrations `060`–`066` are applied to `dev`.

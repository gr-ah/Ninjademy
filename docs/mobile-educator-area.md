# Mobile educator area (Phase C)

## Context

Phases A (web visual belt/grade picker, later simplified to a combined
"Belt · Grade" dropdown per PR #424) and B (mobile parent "add child" flow,
PR #428) are shipped and released (`v1.0.49`). Phase C is the last piece of
the original plan (`docs/belt-grade-visual-picker.md`): mobile has **no
educator surface at all** today — no `(educator)` route group, no
roster/class screens, nothing. This phase builds that from scratch, reusing
the web educator backend (`apps/web/app/(app)/educator/actions.ts`,
`apps/web/lib/queries/schools.ts`) and the already-built mobile `BeltPicker`/
`BeltPickerGroup` and `add-child.tsx` conventions rather than inventing new
patterns.

One relevant fix already landed elsewhere: `User["role"]` (shared types) now
includes `"educator"`. What's still missing is mobile's own role-routing
catching up to that — `apps/mobile/app/_layout.tsx`'s role-fetch cast still
hard-codes `"student" | "parent" | "admin"`, and there's no educator redirect
branch.

No new dependencies, no Supabase migrations — existing RLS
(`062_classes.sql`, `063_educator_student_access.sql`) already grants any
`school_staff` member direct read access to their school's classes/roster/
student rows, and student *creation* reuses the existing admin-client-backed
core logic, just exposed via a new Bearer-authed API route (same shape as
Phase B's `/api/parent/children`).

## 1. Prerequisite: mobile role-routing fix

`apps/mobile/app/_layout.tsx` — widen the role-fetch cast (currently
`data.role as "student" | "parent" | "admin"`) to use the shared
`User["role"]` type directly (import `User` from `@ninjademy/types`) so it
can never drift out of sync again. Add a routing effect mirroring the
existing parent one:
```ts
useEffect(() => {
  if (isLoading || !session || role !== "educator") return;
  if (segments[0] !== "(educator)") router.replace("/(educator)/classes");
}, [role, isLoading, session, segments]);
```
`apps/mobile/lib/store.ts` needs no change — `ProfileFields.role` is already
typed via `User["role"]`.

## 2. New role-gated layout

`apps/mobile/app/(educator)/_layout.tsx` — mirror
`apps/mobile/app/(parent)/_layout.tsx` exactly: redirect to `/(app)/` once
`roleResolved` if `user.role !== "educator"`, render a `SafeAreaView` header
("Ninjademy" / "Educator") over `<Stack screenOptions={{ headerShown: false }} />`.
Since the Stack hides native headers, each screen below needs its own
back/cancel affordance — follow `add-child.tsx`'s existing `‹ Cancel`
`Pressable` convention.

## 3. New read-only query file

`apps/mobile/lib/queries/educator.ts`, following
`apps/mobile/lib/queries/parent.ts`'s exact convention (plain ambient
`supabase` client reads, no admin client, defaults on missing data — RLS
already permits this for any staff member of the school):
- `getStaffSchool(userId): Promise<{ id: string; name: string } | null>`
- `getClassesForSchool(schoolId): Promise<{ id: string; name: string; studentCount: number }[]>`
- `getRosterForClass(classId): Promise<{ id: string; name: string; username: string; paused: boolean }[]>`

Reuse `SchoolClass`/`StudentRosterRow` shapes from `@ninjademy/types` where
the fields line up, rather than redefining ad hoc row types.

## 4. New screens

- `apps/mobile/app/(educator)/classes/index.tsx` — loads the staff's school
  then its classes; list of classes (name + student count), tap →
  `/(educator)/classes/[classId]`.
- `apps/mobile/app/(educator)/classes/[classId]/index.tsx` — roster list
  (name, username, paused indicator, mirroring the parent dashboard's
  chip/paused-dot convention) + a "+ Add student" action →
  `/(educator)/classes/[classId]/add-student`.
- `apps/mobile/app/(educator)/classes/[classId]/add-student.tsx` — mirrors
  `add-child.tsx` structure: fields are **name** (required) and
  **recoveryEmail** (optional) only — no username/password/birth date,
  matching web's `single-add-student-form.tsx` (students get
  auto-generated credentials, no age gate on educator-created accounts).
  Reuses `BeltPickerGroup` as-is, **not** Pro-gated (always active, matching
  web's educator flow). On success, show the generated username + temporary
  password using a **`<Text selectable>`** (React Native's built-in
  long-press-to-copy — no new `expo-clipboard` dependency needed, since
  mobile has none today), then an "Add another student" reset action
  mirroring web's post-create UX.

## 5. New shared core module + API route

Extract `createStudentAccountCore` out of
`apps/web/app/(app)/educator/actions.ts` (currently module-private,
signature `(admin, classId, name, recoveryEmail?, startingLevels?)`, no
caller-identity params — ownership is checked by the caller *before*
invoking it) into a new **plain module** `apps/web/lib/student-account.ts` —
deliberately outside any `"use server"` file, mirroring
`apps/web/lib/child-account.ts`'s established precedent and rationale (an
exported function in a `"use server"` file becomes a directly
client-callable Server Action with client-controlled arguments). While
extracting, add the same `startingLevels` sanitization (drop non-`Subject`
keys, drop non-numeric/NaN levels, clamp to `[1, TOTAL_LEVELS]`) that was
just added to the parent-side core — the identical threat model applies
once this core is reachable from a second, mobile-facing HTTP entry point.

`apps/web/app/(app)/educator/actions.ts` — `createStudentAccount` and
`bulkCreateStudents` import and call the extracted core instead of the
local private function (mechanical, no behavior change).

`apps/web/app/api/educator/students/route.ts` (new) — mirrors
`apps/web/app/api/parent/children/route.ts` exactly:
1. `authRequest(req)` (Bearer or cookie).
2. Re-fetch the caller's role from `users` via the scoped `supabase` client
   — 403 if not `"educator"`.
3. Parse body: `classId`, `name`, `recoveryEmail?`, `startingLevels?`.
4. `verifyClassOwnership(supabase, classId, userId)` (already exported from
   `apps/web/lib/queries/schools.ts`) — 403 if false.
5. `createStudentAccountCore(createAdminClient(), classId, name,
   recoveryEmail, startingLevels)`.
6. Map `{ error, username?, temporaryPassword? }` →
   `ApiResponse<{ username: string; temporaryPassword: string }>`.

## Explicitly out of scope

- No class creation/editing on mobile — stays web-only.
- No bulk CSV roster import on mobile (touch UX mismatch, same call as the
  original plan).
- No co-staff/school-settings management on mobile.

## Data model

No migrations needed. Existing `classes`/`class_students` RLS
(`062_classes.sql`) already grants any `school_staff` member of a school
full read (and, via admin client, write) access; `063_educator_student_access.sql`
extends read access to rostered students' `users`/`subject_levels`/
`game_sessions` rows the same way. Student creation continues to go through
the admin client exactly as web already does — nothing new to grant.

## Verification

- **Web**: new `apps/web/__tests__/api/educator-students.test.ts` mirroring
  `parent-children.test.ts`'s pattern (mock `authRequest` + the extracted
  core; cover 401/403-role/403-ownership/400-validation/200-success/
  400-core-error). Update `apps/web/__tests__/actions/educator-actions.test.ts`
  (or equivalent) only if the extraction changes any observable behavior —
  it shouldn't. `npx tsc --noEmit` and `npx eslint` on all changed files;
  full `npx vitest run` for both apps.
- **Mobile**: `npm run typecheck`; no component-test harness exists in this
  repo (confirmed for Phase B too), so no new `.tsx` tests — rely on manual
  verification.
- **Manual (required)**: sign in as an educator on a booted simulator and
  confirm routing lands on `/(educator)/classes`; class list → roster →
  add-student → credentials display; confirm a parent/student account
  cannot reach any `(educator)` route; confirm a POST to
  `/api/educator/students` for a class outside the caller's school returns
  403.

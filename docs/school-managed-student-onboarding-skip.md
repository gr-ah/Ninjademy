# School-managed students should skip the onboarding age/role gate

## Context

Students created by a teacher/school admin (`createStudentAccountCore`, via
web's roster form or the mobile `/api/educator/students` route) never get a
birth date collected and already have `role: "student"` set directly — they
don't need to declare anything. But the onboarding gate (mobile
`apps/mobile/lib/store.ts`'s `needsOnboarding`, and web's identical
`apps/web/lib/onboarding.ts`) only checks `role === "student" && parent_id
=== null && (birth_month == null || birth_year == null)` — which is also
exactly true for a school-managed student, so they get shown "Welcome to
Ninjademy... Tell us when you were born... I'm setting up Ninjademy as
a..." on both platforms, with no way to distinguish them from a genuine
pre-onboarding self-signup.

**Related discovery, not separate scope:** fixing this requires letting a
student read their own `class_students` row, which currently has **no**
self-read RLS policy at all — only a staff-read one
(`062_classes.sql:56`). That same missing policy means the *existing*
student-side `schoolDisabled`/`schoolPendingApproval` checks
(`isStudentSchoolDisabled`/`isStudentSchoolPendingApproval` in
`apps/web/lib/queries/schools.ts`, called from `getProfile()` with the
student's own session-scoped client) have likely never actually worked —
RLS silently blocks the read, so they always resolve `false`. The migration
this fix needs also happens to fix that dormant bug.

## 1. Migration — student self-read on `class_students`

New migration adding a self-read policy, mirroring `062_classes.sql`'s
existing staff-read policy's style:
```sql
CREATE POLICY "class_students: student can read own row" ON public.class_students
  FOR SELECT
  USING (student_id = auth.uid());
```

## 2. Web — `apps/web/lib/queries/schools.ts` + `lib/auth.ts` + `lib/onboarding.ts`

- Add `hasClassMembership(supabase, studentId): Promise<boolean>` to
  `queries/schools.ts`, alongside `isStudentSchoolDisabled`/
  `isStudentSchoolPendingApproval` (same file, same client-param shape):
  `class_students.select("class_id").eq("student_id", studentId).limit(1)`,
  return `!!data?.length`.
- `apps/web/lib/auth.ts` — add `isSchoolManagedStudent: boolean` to
  `UserProfile`, and a `resolveIsSchoolManagedStudent(supabase, role, userId)`
  resolver (role === "student" ? hasClassMembership(...) : false),
  folded into the existing `Promise.all([resolveSchoolDisabled, ...])` in
  both `getProfile()` and `provisionProfile()`.
- `apps/web/lib/onboarding.ts` — `needsOnboarding(profile)` returns `false`
  when `profile.isSchoolManagedStudent` is true. The 4 existing call sites
  (`(app)/layout.tsx`, `(kid)/layout.tsx`, `onboarding/page.tsx`,
  `auth/callback/route.ts`) need **no changes** — they just call
  `needsOnboarding(profile)` and the new field flows through automatically.

## 3. Mobile — `apps/mobile/lib/store.ts` + `app/_layout.tsx`

- `store.ts` — extend `ProfileFields`/`applyProfile` with
  `isSchoolManagedStudent: boolean`; `needsOnboarding` computation becomes
  `role === "student" && !parentId && !isSchoolManagedStudent && (birthMonth
  == null || birthYear == null)`.
- `_layout.tsx`'s role-fetch effect — after reading `data.role`, if it's
  `"student"`, run one more query (now permitted by the new RLS policy):
  `.from("class_students").select("class_id").eq("student_id",
  sessionUserId).limit(1)` to compute the boolean, then pass it into
  `applyProfile`. Skip this extra round trip entirely for non-student roles.

No `packages/types` change — `schoolDisabled`/`schoolPendingApproval` aren't
shared there either; mobile keeps its own local `ProfileFields`, matching
the established convention of independent web/mobile profile shapes.

## Verification

- **Web**: unit test `needsOnboarding()` with `isSchoolManagedStudent: true`
  and null birth fields → expect `false`. Extend `__tests__/lib/onboarding.test.ts`,
  `__tests__/lib/auth.test.ts`, and `__tests__/lib/queries/schools.test.ts`
  (all three already exist).
- **Mobile**: `npm run typecheck`; no component-test harness exists in this
  repo (same limitation as prior phases).
- **Manual (required)**: log in as a school-created student — should land
  directly in the kid app, no onboarding screen. Log in as a genuine
  self-signup student who hasn't onboarded yet — should still see it.
  Confirm the dormant `schoolDisabled`/`schoolPendingApproval` student
  checks now actually fire (disable a test school, confirm a rostered
  student is blocked, where before this fix they likely weren't).

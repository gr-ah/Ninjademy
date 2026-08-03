# Fix school-approval gate enforcement (web + mobile)

## Context

While shipping the mobile educator area (PR #431), it was flagged that the
admin-gated school-approval feature (PR #416,
`docs/admin-school-approval-gate.md`) only blocks **page renders** —
`schoolDisabled`/`schoolPendingApproval` are computed in `getProfile()` and
checked by `(app)/layout.tsx` and the kid dashboard/play routes, but **no
server action or API route re-checks them**. A staff member whose school was
just disabled by an admin can still call `createStudentAccount` (or any of
the other 22 educator mutations) directly, and the mobile
`/api/educator/students` route has the same gap.

**Scope correction found during investigation:** only `schoolDisabled` is a
real gap. `schoolPendingApproval` is *not* — `getProfile()`'s own comment
states it's "student-only... staff keep full access to set up their school
(classes, co-staff) while pending," and every existing check confirms this:
only the kid/student routes (`(kid)/dashboard`, `(kid)/play/*`) gate on
`schoolPendingApproval`; educator actions never have, by design. So this fix
adds a `schoolDisabled` check to every educator mutation — it does **not**
touch `schoolPendingApproval` anywhere, and doesn't touch the parent side at
all (parents have no school/disabled concept).

No RLS changes: `disabled_at` has no UPDATE grant for `authenticated` (admin/
service-role only), and the codebase's existing precedent for this exact
class of check (`blockedByMfaStepUp` in both `parent/actions.ts` and
`educator/actions.ts`) is already app-layer, not RLS — this fix follows that
same established pattern rather than introducing a new one.

## 1. Web server actions — `apps/web/app/(app)/educator/actions.ts`

Every one of the 23 exported actions already calls `getProfile()` and checks
`profile.role !== "educator"` before doing anything — and `getProfile()`
already resolves `schoolDisabled` for free (via `resolveSchoolDisabled`), so
this costs no extra query. Add a `SCHOOL_DISABLED_ERROR` constant (mirroring
the existing `MFA_STEP_UP_ERROR` constant right above it), matching the kid
dashboard's wording style: `"Your school's access has been disabled. Contact
Ninjademy support for help."` Then, immediately after each action's existing
role check (before any ownership/other checks — cheapest check first), add:
```ts
if (profile.schoolDisabled) return { error: SCHOOL_DISABLED_ERROR }; // or the action's equivalent no-op shape
```

Group by the action's existing return shape (don't skip any — full coverage
is the point of this fix):
- **`{ error: string | null }` shape** (most of them): `createSchoolAndUpgrade`,
  `updateSchoolBranding`, `uploadSchoolLogo`, `updateEducatorName`,
  `updateEducatorEmail`, `createClass`, `updateClass`,
  `setClassLeaderboardEnabled`, `deleteClass`, `createStudentAccount`,
  `removeStudentFromClass`, `deleteStudentAccount`, `updateStudentName`,
  `resetStudentPassword`, `inviteStaffMember`, `acceptStaffInvite`,
  `revokeStaffInvite`, `removeStaffMember` — return
  `{ error: SCHOOL_DISABLED_ERROR }`.
- **`Promise<void>` shape**: `pauseStudent`, `updateStudentLeaderboardOptOut`,
  `updateStudentHintsDisabled`, `resetStudentSubjectProgress`,
  `resetStudentSessionHistory` — bare `return;`, matching how these already
  no-op on a failed ownership check.
- **`Promise<BulkImportResultRow[]>` shape**: `bulkCreateStudents` — map every
  row to an error result, mirroring its existing "Unauthorized" row-mapping:
  `rows.map((row, rowIndex) => ({ rowIndex, name: row.name, status: "error", error: SCHOOL_DISABLED_ERROR }))`.

Verify each function's exact current return type while editing (the grouping
above is from the investigation pass, not a line-by-line transcription) —
correctness here means *every* mutation gets the check, not most of them.

## 2. New mobile-facing API route — `apps/web/app/api/educator/students/route.ts`

This route uses `authRequest`, not `getProfile()`, so it has no `schoolDisabled`
for free. After the existing role check, fetch the school once and gate on it:
```ts
import { getStaffSchool } from "@/lib/queries/schools";
// ...
const school = await getStaffSchool(supabase, userId);
if (school?.disabledAt) {
  return NextResponse.json<ApiResponse<null>>({ data: null, error: SCHOOL_DISABLED_ERROR }, { status: 403 });
}
```
(`SCHOOL_DISABLED_ERROR` as a local const matching the same wording as the
web actions' constant — this file doesn't share a module with `actions.ts`.)

## 3. Mobile UX — `apps/mobile/lib/queries/educator.ts` + `classes/index.tsx`

The mutation is now protected server-side regardless of client (step 2), but
today a disabled educator would just see a raw failed-request error after
tapping "Create account" with no context. Add a friendlier blocking screen,
mirroring web's kid-dashboard pattern:
- `getStaffSchool` — extend the select to include `disabled_at`, extend
  `SchoolRow` with `disabled_at: string | null`.
- `apps/mobile/app/(educator)/classes/index.tsx` — after loading `school`, if
  `school.disabled_at` is set, render a blocking message instead of the class
  list (same wording as web's constant above), skipping the
  `getClassesForSchool` call entirely.

Explicitly do **not** add any `schoolPendingApproval`-equivalent gating on
mobile — per the scope correction above, staff are never gated on pending
approval, matching web's existing (correct) behavior.

## Verification

- **Web**: extend `__tests__/actions/educator-actions.test.ts` with a
  `schoolDisabled: true` profile fixture, spot-checking one action per
  return-shape group (`createStudentAccount`, `pauseStudent`,
  `bulkCreateStudents`) rather than all 23 individually — plus confirm via a
  quick grep pass that every one of the 23 actions got the check (this is a
  correctness-critical fix; missing one silently reopens the gap for that
  action). Extend `__tests__/api/educator-students.test.ts` with a
  school-disabled 403 case (mock `getStaffSchool` to return
  `{ disabledAt: "..." }`). Full `npx vitest run`, `npx tsc --noEmit`,
  `npx eslint` on all changed files.
- **Mobile**: `npm run typecheck`; no component-test harness exists in this
  repo (same limitation noted for prior phases).
- **Manual (required)**: as an admin, disable a test school; confirm the
  educator's existing web session can no longer create/modify anything (not
  just that the dashboard redirects); confirm the mobile app shows the
  blocking message and the add-student API call is rejected with 403.

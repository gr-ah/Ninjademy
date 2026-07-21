# Admin-gated school approval

## Context

Today a school becomes fully live the instant an educator self-serves it via
`createSchoolAndUpgrade()` — staff can create classes and roster students
immediately, and those students can sign in and play right away, with no
Ninjademy review step. The ask: add an approval gate so a **Ninjademy admin
must explicitly approve a school before its rostered students can sign
in/play** — while staff (owner/teachers) keep full ability to set up the
school (create classes, invite co-staff) during the pending period. Admin
approves via a toggle in the existing `/admin/schools` view, and is notified
by email the moment a school signs up, so they know to go review it.

Confirmed explicitly: **every school starts pending, including ones that
already exist today** — no grandfathering. This means the moment this ships,
every currently-operating school's students lose access until an admin
approves each one; the admin should be ready to work through `/admin/schools`
promptly after this deploys.

This mirrors the existing `disabled_at` admin-kill-switch pattern
(`070_school_disabled.sql`) almost exactly, but inverted (null = blocked
instead of null = fine) and scoped to students only, not staff — plus a new
transactional email, following the existing `send-school-invite-email` Edge
Function template.

---

## 1. Migration `supabase/migrations/074_school_approval.sql`

```sql
-- Admin-gated school approval. NULL = pending (blocks rostered students'
-- sign-in/play access until approved), non-null = approved. No backfill —
-- every existing school also starts pending; an admin must explicitly
-- approve each one via /admin/schools, same as new signups. Deliberately no
-- UPDATE grant for authenticated (same posture as disabled_at,
-- 070_school_disabled.sql) — only the service-role client may set this.
ALTER TABLE public.schools ADD COLUMN approved_at TIMESTAMPTZ;
```

## 2. Types — `packages/types/src/index.ts`

Add `approvedAt: string | null;` to `School`, next to `disabledAt`.

## 3. Query layer — `apps/web/lib/queries/schools.ts`

- Add `approved_at`/`approvedAt` to `SchoolRow`, `SCHOOL_COLUMNS`, `toSchool()`.
- New `isStudentSchoolPendingApproval(supabase, studentId): Promise<boolean>`,
  mirroring `isStudentSchoolDisabled` (lines 212-224) exactly — same
  `class_students -> classes -> schools` embed, checking
  `!row.classes?.schools?.approved_at` instead of the disabled-truthy check.

## 4. Access gate — `apps/web/lib/auth.ts`

Add `schoolPendingApproval: boolean` to `UserProfile`. New resolver,
**student-only** (unlike `resolveSchoolDisabled`, which also covers
educators — staff must keep full access while pending):

```ts
async function resolveSchoolPendingApproval(supabase, role: string, userId: string): Promise<boolean> {
  if (role === "student") return isStudentSchoolPendingApproval(supabase, userId);
  return false;
}
```

Call it alongside `resolveSchoolDisabled` in both `getProfile()` and
`provisionProfile()`, spreading `schoolPendingApproval` into the returned
profile the same way.

## 5. Kid-route enforcement (mirror `schoolDisabled`'s exact 4-file pattern)

Add `profile?.schoolPendingApproval` to the existing
`paused || schoolDisabled` redirect checks in:
- `apps/web/app/(kid)/play/layout.tsx`
- `apps/web/app/(kid)/subject/[subject]/page.tsx`
- `apps/web/app/(kid)/play/[subject]/page.tsx`

And a third inline-message branch in `apps/web/app/(kid)/dashboard/page.tsx`
(same styling as the existing `paused`/`schoolDisabled` blocks): *"Your
school is awaiting approval from Ninjademy. Check back soon!"*

## 6. Admin approval action + UI

`apps/web/app/(app)/admin/schools/actions.ts` — new `setSchoolApproved`,
identical shape to `setSchoolDisabled`:

```ts
export async function setSchoolApproved(schoolId: string, approved: boolean): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") return { error: "Unauthorized" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("schools")
    .update({ approved_at: approved ? new Date().toISOString() : null })
    .eq("id", schoolId);
  if (error) return { error: error.message };
  revalidatePath("/admin/schools");
  return { error: null };
}
```

`apps/web/components/admin/admin-schools-view.tsx`:
- `SchoolControls` gets a second toggle button ("Pending" / "Approved") next
  to the existing Active/Disabled toggle, same `useTransition` +
  pending-boolean + inline-error shape as `toggleDisabled`.
- `SchoolListRow` gets a "Pending approval" badge alongside the existing
  "Disabled" badge, conditioned on `!school.approvedAt`.

## 7. Admin email notification on signup

New Edge Function `supabase/functions/notify-school-signup/index.ts`,
copying `send-school-invite-email/index.ts`'s structure exactly (same
`RESEND_API_KEY`/`FROM_EMAIL` env vars, same fetch-to-Resend shape, same
try/catch + status codes): reads `{ schoolName, creatorEmail }` from the
request body, sends to a new `ADMIN_NOTIFICATION_EMAIL` env var (default
`admin@ninjademy.ca`, same `??` fallback style as `FROM_EMAIL`), links to
`${SITE_URL}/admin/schools`, subject like *"New school signup: {schoolName}
— approval needed"*.

Invoked from `createSchoolAndUpgrade`
(`apps/web/app/(app)/educator/actions.ts:143-180`) right after the
`school_staff` insert succeeds, same best-effort/non-blocking call shape as
the existing `inviteStaffMember` → `send-school-invite-email` call:

```ts
// Best-effort email; the school is already created, so don't fail on send.
await admin.functions.invoke("notify-school-signup", {
  body: { schoolName: trimmedName, creatorEmail: profile.email },
});
```

## 8. Educator-facing awareness (small addition, not explicitly requested but needed so staff aren't left guessing why students can't sign in)

A brief inline notice on the educator dashboard
(`apps/web/app/(app)/educator/(dashboard)/dashboard/page.tsx` or wherever the
top of that page renders) when `!school.approvedAt`: *"Your school is
pending Ninjademy approval — students won't be able to sign in until then.
We've notified our team."* Read-only, no new action, minimal diff.

## Not in scope

- No change to `resolveSchoolDisabled`/`disabled_at` — pending-approval and
  admin-disabled remain two independent gates (a school can be both pending
  and later disabled, or approved and disabled, etc.) — `dashboard/page.tsx`
  checks `paused`, then `schoolDisabled`, then `schoolPendingApproval` in
  that order (first match wins, matching the existing precedent of ordered,
  mutually-exclusive inline messages).
- No change to how staff themselves sign in/operate — confirmed unaffected,
  since `resolveSchoolPendingApproval` only branches on `role === "student"`.

## Verification

- `npx tsc --noEmit`, `npx eslint` (targeted files), `npx vitest run` in `apps/web`.
- New/updated tests:
  - `apps/web/__tests__/lib/queries/schools.test.ts` — `isStudentSchoolPendingApproval` cases, `toSchool()` mapping includes `approvedAt`.
  - A `getProfile()`/`resolveSchoolPendingApproval` test (wherever `schoolDisabled`'s equivalent resolver is tested, if it is) confirming educators are never gated by this field even when their school is pending.
  - `apps/web/__tests__/actions/educator-actions.test.ts` — `createSchoolAndUpgrade` invokes `admin.functions.invoke("notify-school-signup", ...)` best-effort (doesn't fail school creation if the invoke errors), mirroring however `inviteStaffMember`'s existing invoke call is (or isn't) currently tested.
  - New test coverage for `setSchoolApproved` in `apps/web/__tests__/actions/admin-schools-actions.test.ts` (or wherever `setSchoolDisabled` is tested), mirroring its cases.
- Migration `074` must be applied to the dev Supabase instance before relying
  on `approved_at` — flag in the PR. **Also flag explicitly in the PR**: once
  applied, every existing school (including any real ones already in dev/prod)
  immediately becomes pending — the admin should be ready to bulk-approve via
  `/admin/schools` right after deploy if that's disruptive.
- `RESEND_API_KEY`/`FROM_EMAIL`/`SITE_URL`/new `ADMIN_NOTIFICATION_EMAIL` env
  vars must be set on the new Edge Function via Supabase Dashboard → Settings
  → Edge Functions before the notification email actually sends — flag as a
  manual deploy step, same as the existing email functions.
- No browser available in this sandbox — flag that manual verification
  (signing up a new school, confirming the admin gets the email, confirming
  a rostered student is blocked until approved, confirming staff can still
  create classes/invite staff while pending, confirming the approve toggle
  unblocks the student) should happen in a running `npm run dev:web` session
  before merge.

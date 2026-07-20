# School students: free paywall access + local-only leaderboard

## Context

Investigation (this session) surfaced a known gap: school-rostered students
(added by an educator, `users.parent_id = null`) can never pass the level-3
paywall — `getEntitlement()` falls through to their own row's
`entitlement_status`, which defaults to `'free'` and nothing ever sets it
(explicit `TODO(educator-billing)` at `apps/web/lib/queries/users.ts:37-42`).
The original plan was to build seat/volume Paddle billing for schools; the
user reconsidered mid-design and decided instead: **schools get free access,
no billing at all.** Bulk pricing is dropped entirely — nothing Paddle-related
changes.

Separately, the user asked to change leaderboard visibility for school
students: today `get_leaderboard_ranked` (migration `032`) ranks every
`role = 'student'` account platform-wide with no school-awareness at all
(confirmed via grep — zero existing school/leaderboard interaction). The ask:
hide school-rostered students from the public/global leaderboard, and give
each school an opt-in **local** leaderboard (school-admin/owner-toggled,
default off) scoped to that school's own roster.

Both changes are additive/subtractive over existing, well-established
patterns (parent-entitlement RPC, `disabled_at`/branding toggle, the
leaderboard RPC wrapper chokepoint) — no new architecture needed.

---

## Part 1 — Remove the level-3 paywall for school students

**File:** `apps/web/lib/queries/users.ts`

`getEntitlement()` currently:
```ts
const { data } = await supabase.from("users")
  .select("parent_id, entitlement_status, trial_ends_at, grace_period_ends_at, current_period_ends_at")
  .eq("id", userId).single();
const row = data as EntitlementDBRow | null;
if (row?.parent_id) { /* RPC to parent */ }
return toEntitlementRow(row);
```

Change:
1. Add `role` to the select and `EntitlementDBRow` type.
2. After the `parent_id` branch, add: if `row.role === "student"` (i.e. no
   parent AND role is student — definitionally a school-rostered account,
   since a parent-created child always has `parent_id` set and a parent's own
   row has `role: "parent"`), return a constant unconditional-access
   entitlement instead of falling through to their real (always-`'free'`)
   row:
   ```ts
   const SCHOOL_STUDENT_ENTITLEMENT: EntitlementRow = {
     entitlementStatus: "active",
     trialEndsAt: null,
     gracePeriodEndsAt: null,
     currentPeriodEndsAt: null,
   };
   ```
   `hasProAccess` already treats `"active"` as permanent access — no changes
   needed to `apps/web/lib/entitlements.ts`, `canAccessLevel`, or either call
   site (`app/(kid)/play/[subject]/page.tsx`, `app/api/sessions/route.ts`).
3. Replace the stale TODO comment with one explaining this is intentional
   (school billing was decided against, not merely deferred).

This is a pure app-code change — **no migration**, no Paddle/env changes, no
UI changes. Note this only affects the *gameplay entitlement check*; it does
not write anything to the DB, so admin's Users tab (which reads the raw
`entitlement_status` column directly) still correctly shows school students
as `free` in the DB sense — that's fine, there's just nothing billed.

**Test:** `apps/web/__tests__/lib/queries/users.test.ts` — add `role` to
existing mock rows (`"parent"` for the current no-parent test, since that
test represents a self-entitled adult account, not a school student), and add
a new case: a `role: "student"`, `parent_id: null` row resolves to
`entitlementStatus: "active"` regardless of its own stored (`'free'`) status.

---

## Part 2 — Hide school students from the public leaderboard; add opt-in per-class leaderboard

**Revised scope (superseding an earlier per-school-wide draft of this
section):** the local leaderboard is scoped to a **class**, not a whole
school, and any staff member of the school — not just the "owner" — can
toggle it for a class they manage. This matches the existing `classes: staff
can update` RLS policy (`062_classes.sql`), which already allows any staff
row (owner or teacher), not owner-only, unlike the school-wide
`disabled_at`/branding controls. The global-leaderboard exclusion (below) is
unaffected by this and stays independent of any class's toggle.

### Data model — new migration `supabase/migrations/071_class_leaderboard.sql`

```sql
-- Opt-in per-class local leaderboard, off by default. Any staff member of
-- the school can toggle it for a class they manage — same authorization as
-- editing the class's name/floor/building (062's "classes: staff can
-- update" RLS policy is not owner-restricted).
ALTER TABLE public.classes ADD COLUMN leaderboard_enabled BOOLEAN NOT NULL DEFAULT false;
GRANT UPDATE (leaderboard_enabled) ON public.classes TO authenticated;
```

Then, in the same migration, `CREATE OR REPLACE` the existing
`get_leaderboard_ranked(p_period, p_subject)` (from `032`) adding one clause
to its final `WHERE`:
```sql
  AND NOT EXISTS (SELECT 1 FROM class_students cs WHERE cs.student_id = u.id)
```
This excludes every school-rostered student from the global/public board —
**independent of any class's `leaderboard_enabled`** (per the user's explicit
confirmation: global exclusion stays unconditional). This is the single
chokepoint both `get_leaderboard` and `get_my_leaderboard_rank` already route
through, so both are fixed by one edit. Hall of Fame (`get_hall_of_fame`) is
deliberately **left untouched** — the ask was specifically "public
leaderboard," and Hall of Fame is a different feature (chronological
achievement log, not competitive ranking).

Add four new functions, mirroring the existing
inner/`get_leaderboard`/`get_my_leaderboard_rank` split and its "only
reachable through SECURITY DEFINER wrappers" grant pattern
(`055_revoke_anon_definer_execute.sql`). None of these accept a
client-supplied class id — each resolves the caller's own class from
`auth.uid()` internally (same defensive posture as `get_parent_entitlement`,
which also ignores a passed id for real user sessions). A student is expected
to belong to exactly one class in practice (`bulkCreateStudents` enrolls a
student into one class at creation time, and there's no "move/add to another
class" action anywhere in `educator/actions.ts`) — `class_students` has no DB
constraint enforcing that, so resolution picks the earliest-enrolled row
(`ORDER BY added_at LIMIT 1`) for determinism, not because multi-class
membership is expected:

```sql
CREATE OR REPLACE FUNCTION get_class_leaderboard_ranked(p_class_id UUID, p_period TEXT, p_subject TEXT)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  WITH source AS ( /* identical to get_leaderboard_ranked's source CTE */ )
  SELECT RANK() OVER (ORDER BY s.xp DESC) AS rank, u.id, ..., s.xp
  FROM source s
  JOIN users u ON u.id = s.user_id
  JOIN class_students cs ON cs.student_id = u.id
  WHERE cs.class_id = p_class_id
    AND u.role = 'student' AND u.paused = false AND u.leaderboard_opt_out = false AND s.xp > 0;
$$;

CREATE OR REPLACE FUNCTION get_my_class_leaderboard(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  SELECT glr.* FROM (
    SELECT cs.class_id FROM class_students cs WHERE cs.student_id = auth.uid()
    ORDER BY cs.added_at LIMIT 1
  ) my_class
  JOIN classes c ON c.id = my_class.class_id
  CROSS JOIN LATERAL get_class_leaderboard_ranked(c.id, p_period, p_subject) glr
  WHERE c.leaderboard_enabled = true
  ORDER BY glr.rank LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION get_my_class_leaderboard_rank(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ SELECT rank, xp FROM get_my_class_leaderboard(p_period, p_subject) WHERE user_id = auth.uid(); $$;

CREATE OR REPLACE FUNCTION get_my_class_leaderboard_status()
RETURNS TABLE(is_school_student BOOLEAN, leaderboard_enabled BOOLEAN)
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  SELECT true, COALESCE(c.leaderboard_enabled, false)
  FROM class_students cs
  JOIN classes c ON c.id = cs.class_id
  WHERE cs.student_id = auth.uid()
  ORDER BY cs.added_at LIMIT 1
  UNION ALL
  SELECT false, false WHERE NOT EXISTS (SELECT 1 FROM class_students WHERE student_id = auth.uid())
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION get_class_leaderboard_ranked FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_my_class_leaderboard, get_my_class_leaderboard_rank, get_my_class_leaderboard_status
  TO authenticated;
REVOKE EXECUTE ON FUNCTION get_my_class_leaderboard, get_my_class_leaderboard_rank, get_my_class_leaderboard_status
  FROM anon;
```

**Why SECURITY DEFINER + auth.uid()-resolved, not a plain table select:**
confirmed via migration `062_classes.sql`'s RLS — `class_students`/`classes`
have **no student-facing SELECT policy**, staff-only. (Side finding, not in
scope to fix here: `isStudentSchoolDisabled()` in
`apps/web/lib/queries/schools.ts`, called from `getProfile()` with the
student's own RLS-scoped client, is a plain table select through this same
unreadable path — meaning `schoolDisabled` likely never actually triggers for
student sessions today. Flagging for awareness; not touching it as part of
this change since it's unrelated to paywall/leaderboard scope.) This is why
the new RPCs must run as SECURITY DEFINER and resolve class membership
themselves from `auth.uid()`, exactly like `get_parent_entitlement` (038) and
`is_authorized_for_student` (064) already do for the same reason.

### Types — `packages/types/src/index.ts`

- Add `leaderboardEnabled: boolean` to `SchoolClass`.

### Query layer

- `apps/web/lib/queries/schools.ts` — add `leaderboard_enabled` to the class
  row mapping (`ClassRow`, `toSchoolClass()`, `getClassesForSchool`).
- `apps/web/lib/queries/leaderboard.ts` — add `getMyClassLeaderboard()`,
  `getMyClassLeaderboardRank()`, `getMyClassLeaderboardStatus()`, mirroring
  `getLeaderboard`/`getMyLeaderboardRank`'s exact shape (RPC call, row
  mapping, `console.error` + empty/default fallback on error).

### Educator-facing toggle

- **`apps/web/app/(app)/educator/actions.ts`** — new
  `setClassLeaderboardEnabled(classId, enabled): Promise<{error: string | null}>`,
  same auth shape as `updateClass` (line 307-317: profile role `educator`
  check + `verifyClassOwnership(supabase, classId, profile.id)` — this
  already allows any staff of the class's school, not owner-only), using the
  regular `createClient()` since RLS permits any staff to write this column
  post-migration.
- **`apps/web/components/educator/class-controls.tsx`** — add a toggle
  button (label flips "Leaderboard: Off"/"Leaderboard: On") next to the
  existing Edit/Delete controls, `useTransition`-backed like the rest of this
  component, calling `setClassLeaderboardEnabled`. No new component needed —
  this is the existing per-class controls component
  (`apps/web/app/(app)/educator/(dashboard)/classes/[classId]/page.tsx` is
  its only caller).

### Kid-facing leaderboard page

**`apps/web/app/(kid)/leaderboard/page.tsx`** — after resolving `profile`,
call `getMyClassLeaderboardStatus(supabase)`:
- Not a school student → unchanged behavior (existing
  `getLeaderboard`/`getMyLeaderboardRank`, global board).
- School student, `leaderboardEnabled: true` → call
  `getMyClassLeaderboard`/`getMyClassLeaderboardRank` instead, feed the same
  `<LeaderboardTable>` (identical `LeaderboardEntry`/`MyLeaderboardRank`
  shape, no component changes needed — `LeaderboardTable`/`LeaderboardTabs`
  are pure presentational and class-agnostic already).
- School student, `leaderboardEnabled: false` → skip both leaderboard calls,
  render a short explanatory message ("Your class hasn't turned on the
  leaderboard yet — ask your teacher!") instead of `<LeaderboardTable>`. Tabs
  (`period`/`subject` filters) still make sense to keep since the local board
  supports the same params — only the "no leaderboard yet" state replaces the
  table.

No changes to `LeaderboardTabs`/`LeaderboardTable` — both already take
period/subject/entries/rank as plain props, agnostic to global vs. local.

### Verification

- `npx tsc --noEmit`, `npx eslint`, `npx vitest run` in `apps/web`.
- New/updated tests:
  - `apps/web/__tests__/lib/queries/users.test.ts` (Part 1, above).
  - `apps/web/__tests__/lib/queries/leaderboard.test.ts` — add cases for the
    three new query functions (mock RPC response mapping + error fallback),
    mirroring existing `getLeaderboard`/`getMyLeaderboardRank` test shape.
  - `apps/web/__tests__/lib/queries/schools.test.ts` — `toSchoolClass()`
    mapping includes `leaderboardEnabled`.
  - `apps/web/__tests__/components/educator/class-controls.test.tsx` (or
    equivalent) — toggle renders and calls `setClassLeaderboardEnabled`, if a
    test file for this component exists already; add one if not.
- Migration must be applied to the dev Supabase instance before relying on
  `leaderboard_enabled`/the new RPCs (per this repo's migrations-only DB
  rule) — flag in the PR.
- No browser available in this sandbox — flag that manual verification
  (school student no longer appears on/sees the global board; toggling a
  class's leaderboard on as any staff member surfaces the local board to that
  class's students; a school student now passes the level-3 paywall with
  billing disabled) should happen in a running `npm run dev:web` session
  before merge.

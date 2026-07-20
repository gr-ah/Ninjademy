# Per-subject starting belts + class grade/division fields

## Context

Two additive requests for the educator/school feature:

1. Today every new student (single-add or bulk CSV) always starts at White
   Belt Level 1 in all 5 subjects — seeded unconditionally by the
   `handle_new_user()` DB trigger (`supabase/migrations/025_student_username.sql`),
   with no override point anywhere in the creation flow. A school
   admin/teacher should be able to pick a **separate starting belt per
   subject** (confirmed: per-subject, not one belt applied uniformly) for a
   student who's transferring in with existing progress. Confirmed to apply
   to **both** the single-add form and the bulk CSV import flow.
2. Classes currently have `name`, `floor`, `building` (all optional except
   name). Add optional `grade` and `division` fields, editable the same way
   as floor/building.

Both are additive, low-risk changes over well-established patterns (belt
system, CSV parsing, the create/edit-class action pair) — no new
architecture.

---

## Feature A — Per-subject starting belts

### A.1 — `apps/web/lib/belts.ts`: two small helpers

Add next to `getBeltIndexForLevel`/`getBeltForLevel`:

```ts
/** Case-insensitive lookup of a belt's index by name. Undefined if no match. */
export function beltIndexForName(name: string): number | undefined {
  const normalized = name.trim().toLowerCase();
  const index = BELTS.findIndex((b) => b.name.toLowerCase() === normalized);
  return index === -1 ? undefined : index;
}

/** First level of the given belt index (0 → 1, 1 → 11, ...). */
export function levelForBeltIndex(beltIndex: number): number {
  return beltIndex * LEVELS_PER_BELT + 1;
}
```

`levelForBeltIndex` centralizes the `confirmIndex * LEVELS_PER_BELT + 1`
formula already duplicated inline in `subject-reset-modal.tsx` — leave that
file alone (touch only what's needed for this feature), just don't
re-duplicate the formula a third time in the new code.

### A.2 — `apps/web/app/(app)/educator/actions.ts`: thread `startingLevels` through

New local type near `CreateStudentResult`:

```ts
type StartingLevels = Partial<Record<Subject, number>>;
```

`createStudentAccountCore(admin, classId, name, recoveryEmail?, startingLevels?: StartingLevels)`
— after the `class_students` insert succeeds, before returning success:

```ts
if (startingLevels) {
  for (const [subject, level] of Object.entries(startingLevels) as [Subject, number][]) {
    if (level <= 1) continue; // White Belt Level 1 already matches the trigger default
    const { error } = await upsertSubjectLevel(authData.user.id, subject, level, 0);
    if (error) console.error(`Failed to seed starting belt for ${subject}`, error);
  }
}
```

Best-effort, matching `handle_new_user()`'s own "never block signup on a
non-critical write" posture — a belt-seed failure never fails account
creation; worst case the student falls back to White Belt Level 1 for that
subject. Import `upsertSubjectLevel` from `@/lib/queries/subject-levels`.

`createStudentAccount(classId, name, recoveryEmail?, startingLevels?: StartingLevels)`
and `bulkCreateStudents(classId, rows: { name; recoveryEmail?; startingLevels?: StartingLevels }[])`
both thread the new param straight through to `createStudentAccountCore` —
no other logic changes (the 3 early-return error branches in
`bulkCreateStudents` only echo `name`/`rowIndex`, untouched).

### A.3 — `apps/web/lib/csv.ts`: 7-column format

New format, positional, in `SUBJECTS` order (`math,reading,science,writing,coding`):

```
name,recovery_email,math,reading,science,writing,coding
Ava Chen,,White Belt,Yellow Belt,,,
Liam Ortiz,parent@example.com,,,,,Green Belt
```

- Col 1 name (required), col 2 recovery_email (optional), cols 3-7 belt name
  per subject (optional, blank = default White Belt), matched
  case-insensitively via `beltIndexForName`.
- Replace the current `line.indexOf(",")` first-comma-only split with a full
  `line.split(",").map(c => c.trim())` positional parse — the existing
  2-column behavior is a strict subset (a 2-cell line parses identically).
- Invalid belt name → row error: `"${cell}" is not a valid belt for ${subject}"`
  (capitalize `subject` locally with a tiny helper — don't import
  `SUBJECT_CONFIG` from `subject-config.tsx` into this plain utility module
  just for a label string, since that file also pulls in five React icon
  components; a one-line `subject[0].toUpperCase() + subject.slice(1)` is
  enough).
- Extra cells beyond column 7 are silently ignored (matches the file's
  existing tolerant style — e.g. spreadsheet-export trailing commas).
- `ParsedCsvRow` gains `startingLevels?: Partial<Record<Subject, number>>`
  (only set when at least one belt cell was non-blank).
- Update the file's leading doc-comment to describe the new 7-column format.
- **Known limitation, unchanged in spirit**: a comma inside a name still
  breaks parsing (already documented/UI-hinted as unsupported) — now it
  shifts subsequent columns instead of just corrupting the email cell. Not
  fixing (no quoted-field support is a deliberate existing constraint); just
  keep the existing "no commas in names" hint visible in the UI copy.

### A.4 — `apps/web/components/educator/single-add-student-form.tsx`: 5 belt selects

Add `const [beltIndices, setBeltIndices] = useState<Record<Subject, number>>({math:0, reading:0, science:0, writing:0, coding:0})`.
Render a labeled `<select>` per subject (options built from
`BELTS.map((belt, i) => <option value={i}>{belt.name}</option>)`) in a
`grid grid-cols-2 sm:grid-cols-3 gap-2` — the same grid pattern
`student-subject-grid.tsx` already uses to loop over `SUBJECTS` — under a
"Starting belts (optional)" label, between the recovery-email field and the
submit button.

On submit:
```ts
const startingLevels = Object.fromEntries(
  SUBJECTS.map((s) => [s, levelForBeltIndex(beltIndices[s])])
) as Record<Subject, number>;
const result = await createStudentAccount(classId, name.trim(), recoveryEmail.trim() || undefined, startingLevels);
```
(Always passing all 5 is fine — the server already skips level-1 no-ops.)
Reset `beltIndices` to all-zero alongside the existing name/email reset on
success.

### A.5 — `apps/web/components/educator/bulk-add-roster-form.tsx`: preview columns

Add 5 more `<th>`/`<td>` pairs to the preview table, single-letter headers
(M/R/S/W/C) with a `title` tooltip for the full subject name, cell shows
`getBeltForLevel(row.startingLevels[subject]).name` or `"—"` when unset. No
change needed to `handleConfirm` — `parsed` (now including
`startingLevels`) is already passed straight through to `bulkCreateStudents`
with no repacking. Update the paste/upload helper text and placeholder
example to describe the new 7-column format.

`bulk-import-results-table.tsx`: **no change** — it's scoped to account
creation success/failure, not starting progress.

### A.6 — Types

No `packages/types` changes needed for this feature — `Subject` already
exists and every new type here is `Partial<Record<Subject, number>>`,
local to the two web-only files that need it.

---

## Feature B — Class grade + division

### B.1 — Migration `supabase/migrations/073_class_grade_division.sql`

Mirrors the floor/building pattern (`069_school_address_class_location.sql`
+ `071_class_location_update_grant.sql`) in one file:

```sql
-- Optional grade + division on classes, for schools that group by grade
-- level and/or run multiple parallel sections. Same free-form TEXT +
-- length-CHECK + column-scoped GRANT pattern as floor/building. classes RLS
-- ("classes: staff can update", 062_classes.sql) already allows any staff
-- of the school to update, not owner-restricted, so no new RLS policy.
ALTER TABLE public.classes
  ADD COLUMN grade TEXT,
  ADD COLUMN division TEXT;

ALTER TABLE public.classes
  ADD CONSTRAINT classes_grade_length CHECK (char_length(grade) <= 30),
  ADD CONSTRAINT classes_division_length CHECK (char_length(division) <= 50);

-- 062_classes.sql's INSERT grant is table-wide already; UPDATE needs the
-- same explicit column grant floor/building got in 071.
GRANT UPDATE (grade, division) ON public.classes TO authenticated;
```

### B.2 — `apps/web/app/(app)/educator/actions.ts`

New constants near `MAX_FLOOR_LENGTH`/`MAX_BUILDING_LENGTH`:
`MAX_GRADE_LENGTH = 30`, `MAX_DIVISION_LENGTH = 50`.

`createClass(name, floor?, building?, grade?, division?)` and
`updateClass(classId, name, floor?, building?, grade?, division?)` both get
the same trim/validate/include-in-payload treatment as floor/building,
appended right after that existing block.

### B.3 — `apps/web/components/educator/create-class-form.tsx`

Add `grade`/`division` state and a second `flex gap-2` input row, mirroring
the existing building/floor row exactly (same `inputClass`, same optional
placeholder style — "5th Grade", "Section A"). Thread into the `createClass`
call.

### B.4 — `apps/web/components/educator/class-controls.tsx`

Add `currentGrade`/`currentDivision: string | null` props, matching state,
two more inline `<input aria-label="Grade">`/`<input aria-label="Division">`
in edit mode (add `flex-wrap` to the existing input row's className since
it's growing from 3 to 5 inputs — smallest diff over restructuring into
multiple rows), reset them in Cancel, thread into `updateClass`.

### B.5 — `apps/web/app/(app)/educator/(dashboard)/classes/[classId]/page.tsx`

Add `grade, division` to the raw `.select(...)` string and its inline type,
pass through to `<ClassControls>`. Render as a second `<p>` line under the
existing building/floor `location` line (kept separate — grade/division is
"what class," floor/building is "where physically," don't concatenate into
one string).

### B.6 — `apps/web/lib/queries/schools.ts`

`ClassRow` gets `grade: string | null; division: string | null;`,
`toSchoolClass()` maps them through, `getClassesForSchool`'s select string
gains `grade, division`.

### B.7 — `packages/types/src/index.ts`

`SchoolClass` gets `grade: string | null; division: string | null;` after
`building`.

---

## Verification

- `npx tsc --noEmit`, `npx eslint` (targeted files), `npx vitest run` in `apps/web`.
- **`apps/web/__tests__/lib/csv.test.ts`** (exists, extend): belt columns
  parse into `startingLevels` in subject order; blank cells omitted;
  case-insensitive match; invalid belt name → row error naming the subject
  and excludes the row; a plain 2-column row still parses with
  `startingLevels` undefined (backward compat); update the existing
  comma-in-name test to match the new failure mode (columns shift instead of
  just the email cell) if its current assertion no longer holds.
- **`apps/web/__tests__/actions/educator-actions.test.ts`** (exists,
  extend): `startingLevels` calls `upsertSubjectLevel` per non-White-Belt
  subject and skips level-1 entries; a belt-seed failure doesn't fail
  `createStudentAccount`/`bulkCreateStudents` (still reports success);
  `createClass`/`updateClass` grade/division length validation and
  null-on-blank, mirroring the existing floor/building test groups exactly.
- **`apps/web/__tests__/components/educator/class-controls.test.tsx`**
  (exists, extend): prefill/save/cancel for grade/division, mirroring the
  existing floor/building cases.
- **`apps/web/__tests__/lib/queries/schools.test.ts`** (exists, extend):
  `toSchoolClass` mapping includes grade/division; update the
  `getAllSchoolsWithRosters` composed-object test's expected shape to
  include `grade: null, division: null`.
- New test files for `single-add-student-form.tsx`/`bulk-add-roster-form.tsx`
  (neither has one today): add basic coverage given both are gaining
  meaningfully more interactive state — belt selects default correctly and
  feed the right payload; bulk preview renders belt columns and passes
  `startingLevels` through unmodified. `create-class-form.tsx` has no
  existing test file either and the action-layer tests already cover its
  call contract, so skip adding one unless requested.
- Migration `073` must be applied to the dev Supabase instance before
  `grade`/`division` are usable — flag in the PR.
- No browser available in this sandbox — flag that manual verification
  (creating a student with non-default per-subject belts and confirming
  their dashboard reflects the right level per subject; bulk-importing a CSV
  with belt columns; editing a class's grade/division) should happen in a
  running `npm run dev:web` session before merge.

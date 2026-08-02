# Visual belt/grade picker for parent & educator settings

## Context

Parents and educators currently set a child's/student's starting belt per
subject through a plain text `<select>` dropdown (belt name only, no color) —
in `create-child-form.tsx` (parent, Pro-gated, `docs/pro-gated-parent-starting-belts.md`)
and `single-add-student-form.tsx` (educator, `docs/starting-belts-class-grade-division.md`).
Meanwhile, the app already has a colored-pill belt display (used read-only in
`subject-level-grid.tsx` / `student-subject-grid.tsx`) and a "Belt Name ·
Grade X" caption convention (`belt-path.tsx`) — but these two things were
never connected: the *setter* isn't visual, and the *display* doesn't show
grade.

Goal: make both the **setting** and **display** of belts/grades visual for
parents and educators, on web and mobile, without changing the underlying
belt/grade taxonomy at all (`docs/NinjademyProjectK7ExplorationReport.md`
stays authoritative — `apps/web/lib/belts.ts` and `apps/web/lib/curriculum.ts`
are read-only inputs to this work, never edited).

Confirmed scope decisions:
- **Platform: web + mobile**, even though mobile today has *no* educator area
  and *no* child-creation flow at all — this is knowingly building new mobile
  surface, not just porting an existing screen.
- **Picker interaction (updated):** originally a Belts/Grades segmented
  toggle switched every swatch's caption between belt name and grade label.
  That shipped in PR #423, then was replaced in PR #424 with **one dropdown
  per subject** whose options combine both in a single label (e.g. "White
  Belt · Kindergarten", "Yellow Belt · Grade 1") — no toggle, no swatch grid.
  Coding's dropdown stays belt-name-only since it has no grade mapping. Any
  remaining phase that ports this picker (mobile) should build the
  **current** dropdown design, not the original toggle/grid one described in
  the Phase A write-up below (kept for history).

Because mobile has nothing to attach an educator picker to, this ships in
three phases as separate PRs:

- **Phase A (web)** — visual picker + display enhancements. Self-contained,
  no new API surface, no schema changes.
- **Phase B (mobile, parent)** — new "add child" screen + one new API route.
  Reuses the existing `(parent)` route group.
- **Phase C (mobile, educator)** — an entire new role surface (layout,
  roster/class read screens, add-student screen, new API route) since none
  exists today. Largest, ships last.

No Supabase migration is needed anywhere in this plan — `createChildAccount`/
`createStudentAccount` already accept `startingLevels`, `subject_levels`
already stores the result, and Pro-entitlement re-checks already exist
server-side.

## Phase A — Web: shared visual belt/grade picker

**Status: shipped, then redesigned.** PR #423 shipped the toggle/swatch-grid
design described below. PR #424 replaced it with a per-subject `<select>`
dropdown — see "Current design" immediately after this subsection for what
`apps/web/components/belt-picker.tsx` actually looks like today. The
toggle/grid spec is kept only as history; don't port it to mobile.

### Current design (as of PR #424)

`BeltPicker` renders one native `<select id="belt-picker-{subject}">` per
subject, `<label htmlFor>` set to `SUBJECT_CONFIG[subject].label`. Each of
the 10 `<option value={i}>` is labeled `${belt.name} · ${gradeFor(subject,
i)}` (e.g. "White Belt · Kindergarten"), except for `subject === "coding"`
where the label is `belt.name` alone — same suppression rule as before, just
applied to the option text instead of a caption. `gradeFor` reuses
`gradeLabel` from `lib/curriculum-grade-groups.ts` (not a raw `tier.grade`
string — that formatter didn't exist when Phase A originally shipped but
does now, see `subject-level-grid.tsx`/`student-subject-grid.tsx`'s "Belt ·
Grade X" pill convention). `BeltPickerGroup` just lays out one `BeltPicker`
per subject in a `grid-cols-2` — it no longer owns any caption-mode state,
since belt and grade are now one label instead of two views of the same
value. No swatches, no toggle, no radiogroup/roving-tabindex keyboard
handling — a native `<select>` gets keyboard and screen-reader support for
free.

### Original toggle/grid spec (superseded, kept for history)

### New component: `apps/web/components/belt-picker.tsx`

Two exports:

- **`BeltPicker`** — renders one subject's row of 10 clickable belt swatches.
  ```ts
  interface BeltPickerProps {
    subject: Subject;
    label: string;              // SUBJECT_CONFIG[subject].label
    value: number;               // belt index 0-9
    onChange: (beltIndex: number) => void;
    captionMode: "belts" | "grades";
    disabled?: boolean;
  }
  ```
  - `role="radiogroup"` wrapper (`aria-label={label}`), one `role="radio"`
    `<button>` per `BELTS[i]`, `aria-checked={i === value}`.
  - Swatch: small rounded circle, `background: belt.hex`, `backgroundImage:
    belt.swatch` override for Black Stripe (existing field on the `Belt`
    type).
  - Caption under each swatch:
    - `captionMode === "belts"` → `belt.name`
    - `captionMode === "grades"` → `subject === "coding" ? belt.name :
      `Grade ${getCurriculumTier(subject,
      getBeltDifficulty(levelForBeltIndex(i))).grade}`` — same suppression
      rule as `belt-path.tsx:146`, using the raw `tier.grade` string directly
      (there is no separate "Kindergarten"-style formatter anywhere in the
      codebase — `curriculum-grade-groups.ts` only exports
      `groupSubjectsByGrade`, not a label formatter).
  - Selected state: checkmark overlay (reuse the inline SVG check path
    already used in `belt-path.tsx:101-115`) plus a focus/selection ring —
    never rely on color alone (Black Belt vs. Black Stripe are both
    near-black).
  - Click → `onChange(i)`. Arrow-key roving within the radiogroup (standard
    pattern: only the checked swatch is tab-stoppable; ArrowLeft/Right moves
    selection) since this is an adult-facing settings control, not the kid
    game UI — keyboard/screen-reader support matters here.

- **`BeltPickerGroup`** — owns the toggle and lays out one `BeltPicker` per
  subject.
  ```ts
  interface BeltPickerGroupProps {
    beltIndices: Record<Subject, number>;
    onChange: (subject: Subject, beltIndex: number) => void;
    disabled?: boolean;
  }
  ```
  - Owns `const [captionMode, setCaptionMode] = useState<"belts" |
    "grades">("belts")` — this is the only new state; forms don't need to
    manage it.
  - Renders a two-button segmented toggle (`aria-pressed` pattern) above a
    `grid-cols-2` of `BeltPicker`s — matches the existing grid layout the
    `<select>`s used, just swap what's inside each cell.

### Integration (minimal diff, no logic changes)

In both `apps/web/components/parent/create-child-form.tsx` (~line 134) and
`apps/web/components/educator/single-add-student-form.tsx` (~line 105),
replace the `grid-cols-2` of `<select>` elements with:

```tsx
<BeltPickerGroup
  beltIndices={beltIndices}
  onChange={(subject, i) => setBeltIndices((prev) => ({ ...prev, [subject]: i }))}
  disabled={loading}
/>
```

`beltIndices` state, `DEFAULT_BELT_INDICES`, and the `levelForBeltIndex`
conversion at submit time are unchanged — this only replaces the rendered
control, not the data flow into `createChildAccount`/`createStudentAccount`.

**Test fallout to fix in the same PR:** existing tests query the old
`<select>` via `getByLabelText("Math")` + `selectOptions`
(`apps/web/__tests__/components/parent/create-child-form.test.tsx:108,113,118,146`
and the educator equivalent). These must become `getByRole("radio", { name:
/Yellow Belt/i })`-style queries scoped within `getByRole("radiogroup", {
name: "Math" })`, since there's no longer a single labeled control.

### Display enhancement: add grade suffix to existing belt pills

`apps/web/components/parent/subject-level-grid.tsx` (~line 85-90) and
`apps/web/components/educator/student-subject-grid.tsx` (~line 78-83) both
render:
```tsx
<span style={{ background: belt.hex, color: readableTextOn(belt.hex) }}>{belt.name}</span>
```
Change the text content to follow the exact `belt-path.tsx:146` convention:
```tsx
{subject === "coding" ? belt.name : `${belt.name} · Grade ${getCurriculumTier(subject, getBeltDifficulty(level)).grade}`}
```
Add the `getCurriculumTier` import from `@/lib/curriculum` in both files
(`getBeltDifficulty` is already available from `@/lib/belts`). Since captions
get longer (e.g. "Black Stripe Belt · Grade G6-7"), drop `whitespace-nowrap`
on the pill or let it wrap — flag as a visual QA check (see Verification).
Keep the two files' duplicated logic as-is; they're intentionally separate
per their existing header comments, don't extract a shared helper.

### Bulk-import preview: add a color dot (text stays authoritative)

`apps/web/components/educator/bulk-add-roster-form.tsx` (~line 108-121)
preview-table cell currently renders `getBeltForLevel(level).name` as plain
text. Add a small `<span>` color dot (`background: belt.swatch ??
belt.hex`) before the name. This is display-only — the CSV input format
itself (belt name as text) is unchanged, since bulk import is inherently
text/paste-driven and shouldn't gain a picker UI.

## Phase B — Mobile: parent "add child" flow

Today, `apps/mobile/app/(parent)/dashboard/index.tsx`'s empty state says "Add
a child from the web dashboard" — there is no in-app creation flow. This
phase adds one.

### New API route: `apps/web/app/api/parent/children/route.ts`

Mirrors the existing `apps/web/app/api/parent/pause-child/route.ts` pattern
(Bearer-or-cookie auth via `authRequest`/`api-auth.ts`, `ApiResponse<T>`
response shape). `createChildAccount` is currently a `"use server"` action
tied to cookie-based `getUser()`/`getProfile()`, so it can't be called
directly from a Bearer-authenticated route.

**Required refactor:** extract a `createChildAccountCore(...)` out of
`createChildAccount` in `apps/web/app/(app)/parent/actions.ts`, matching the
existing `createStudentAccountCore` pattern already used in
`educator/actions.ts` (that function is currently module-private — export it
as needed, for both this route and Phase C's educator route). The server
action keeps its cookie-based auth path; the new route resolves
`userId`/profile via `authRequest`, then calls the same core. The
Pro-entitlement re-check for `startingLevels` (already present in
`createChildAccount`) must live in the extracted core so both callers get
it — never trust the mobile request body's Pro status.

### New mobile screen: `apps/mobile/app/(parent)/add-child.tsx`

Fields mirror `create-child-form.tsx`: name, username, password, recovery
email (optional), birth month/year (check `apps/mobile/app/(auth)/` for an
existing date-of-birth picker pattern to reuse rather than inventing one),
and the Pro-gated starting-belt picker.

- Entry point: wire a working "+ Add child" action from the dashboard's
  empty state / child-chip row (replacing the current dead-end copy) via
  `router.push`.
- Belt picker: port `BeltPicker`/`BeltPickerGroup` to React Native as
  `apps/mobile/components/BeltPicker.tsx` — matching the **current** web
  design (per-subject combined "Belt · Grade" dropdown, see Phase A above),
  not the original toggle/swatch-grid spec. React Native has no native
  `<select>`; since the repo has no picker dependency yet
  (`@react-native-picker/picker` etc. would need approval per CLAUDE.md),
  build the option list as a `Pressable` that opens a `Modal` with one row
  per belt (label same as web: `${belt.name} · ${gradeFor(...)}`, belt-only
  for Coding) — no swatches or segmented toggle needed. **Note:** an earlier
  draft of this component (`apps/mobile/components/BeltPicker.tsx`,
  uncommitted on `feat/mobile-add-child-flow`) still implements the
  superseded toggle/grid version and needs to be rebuilt against this
  design before that branch ships.
- **New required file:** `apps/mobile/lib/curriculum.ts` — mobile has
  `getBeltDifficulty` already (mirrored in `apps/mobile/lib/belts.ts`) but
  has no curriculum-tier→grade table at all. Port `CURRICULUM`/
  `getCurriculumTier` verbatim from `apps/web/lib/curriculum.ts`, following
  the same independent-copy convention the codebase already uses for
  `belts.ts` (not shared via `packages/types`).
- Pro-gating on mobile: simplest correct approach is to show the picker
  unconditionally and let the server-side re-check in
  `createChildAccountCore` silently drop `startingLevels` for non-Pro
  parents (same defense-in-depth web already relies on) — avoids adding new
  entitlement-fetch plumbing to mobile for a first pass. This means non-Pro
  parents briefly see a control that won't take effect; acceptable for v1,
  flag as a possible follow-up if product wants it hidden outright.

## Phase C — Mobile: new educator area (ship as its own PR/milestone)

Mobile has zero educator surface today — no `(educator)` route group, no
roster/class screens, and the auth store's role type/routing doesn't even
account for `"educator"` yet. This phase is genuinely new feature work, not
an extension.

### Prerequisite: fix the mobile role-type gap

`apps/mobile/lib/store.ts`'s `applyProfile` and
`apps/mobile/app/_layout.tsx`'s role-fetch cast (line ~118: `data.role as
"student" | "parent" | "admin"`) both omit `"educator"` even though
`User["role"]` (from `@ninjademy/types`) already includes it. Today an
educator signing into the mobile app is silently treated as a student. Fix
both call sites, and add a routing effect analogous to the existing parent
one (`_layout.tsx` ~line 217-219): redirect `role === "educator"` to
`/(educator)/classes`.

### New layout: `apps/mobile/app/(educator)/_layout.tsx`

Mirror `apps/mobile/app/(parent)/_layout.tsx`'s redirect-until-role-resolved
pattern exactly.

### New read-only query file: `apps/mobile/lib/queries/educator.ts`

Port read logic directly from `apps/web/lib/queries/schools.ts`
(`getStaffSchool`, `getClassesForSchool`, `getRosterForClass`) — the
underlying RLS policies (`supabase/migrations/062_classes.sql`, `"classes:
staff can read"` / `"class_students: staff can read"`) already allow any
`school_staff` member direct `SELECT` access, so these can be plain Supabase
client queries, no new API route needed for reading.

### New screens

- `apps/mobile/app/(educator)/classes/index.tsx` — read-only class list (no
  create/edit — that stays a web-only capability).
- `apps/mobile/app/(educator)/classes/[classId]/add-student.tsx` — mirrors
  `single-add-student-form.tsx` (name, recovery email, starting-belt picker —
  not Pro-gated, matching existing web behavior). Reuses the same mobile
  `BeltPicker` built in Phase B. On success, show the generated
  username/temporary password via a copy-to-clipboard field (check for an
  existing mobile equivalent of `apps/web/components/parent/copy-field.tsx`;
  if none, add `apps/mobile/components/CopyField.tsx` using
  `expo-clipboard`).

### New API route: `apps/web/app/api/educator/students/route.ts`

Same shape as Phase B's parent route: `authRequest` for Bearer auth, verify
the caller is `"educator"` and owns the target class via
`verifyClassOwnership` (already exported from
`apps/web/lib/queries/schools.ts`), then call `createStudentAccountCore`
directly — export it from `educator/actions.ts` (currently module-private;
no other refactor needed here, unlike the parent side).

### Explicitly out of scope

Do not port `bulk-add-roster-form.tsx` (CSV paste/upload + preview table) to
mobile — bulk roster import is a once-a-term desktop workflow; the touch UX
doesn't fit. Single-add only on mobile.

## Verification

- **Web unit tests** (`cd apps/web && npx vitest run`):
  - `apps/web/__tests__/components/belt-picker.test.tsx` (done, PR #424) —
    each subject's dropdown defaults to White Belt; options combine belt +
    grade except Coding (belt-only); `onChange` fires with the selected
    index; one option per belt for every subject.
  - `create-child-form.test.tsx` / `single-add-student-form.test.tsx` (done,
    PR #424) — use `getByLabelText(subject)` + `selectOptions` against the
    dropdown, same query shape as before Phase A ever shipped.
  - Update `subject-level-grid.test.tsx` (and add a new test file for
    `student-subject-grid.tsx`, which has none today) — assert the `· Grade
    X` suffix appears and is suppressed for Coding.
  - Update `bulk-add-roster-form.test.tsx` — assert the preview table's
    color dot renders.
- **Typecheck/lint**: `npm run typecheck && npm run lint` from repo root
  after each phase.
- **Manual/visual (required):**
  - Web: `npm run dev:web`, click through both forms, verify the combined
    "Belt · Grade" dropdown options render fully (long ones like "Black
    Stripe Belt · Grade 6" shouldn't get clipped) and Coding's dropdown stays
    belt-only. Run the `accessibility-audit` skill against the new picker
    specifically, since this is a real-adult-user control (keyboard nav,
    screen reader labels) — though a native `<select>` should need little
    beyond a label/id check.
  - Mobile: per `docs/MOBILE_E2E.md`, boot a simulator and manually run the
    new parent add-child flow and (once Phase C ships) the educator sign-in
    → class list → add-student flow. Author new Maestro flow files for both
    once the existing flow directory is located.
- **Confirm before merging Phase B/C**: no Supabase migration is created
  anywhere in this plan — if implementation reveals a need for one, stop and
  re-check against the "keep belt/grading as defined" constraint before
  proceeding.

# AI-Generated Assignments for Educators & Parents

> **Implementation notes (added post-merge, 2026-08-04):** shipped in PR #440
> against `dev`. A few details below changed between planning and merge:
> - Migrations landed as `079_assignments.sql` / `080_fix_delegate_assignment_question_detail.sql`, not `077`/`078` — `dev` had already claimed those numbers for an unrelated school-RLS fix by the time this merged.
> - Generation is the `generateAssignment` **server action** in `apps/web/lib/actions/assignments.ts`, not a separate `POST /api/assignments/generate` route — matches this repo's convention that dashboard mutations are server actions, gameplay-only endpoints are API routes.
> - Target-authorization ended up reusing `verifyClassOwnership`/`verifyStudentAccess` (`apps/web/lib/queries/schools.ts`) and `verifyChildOwnership`/`getChildren` (`apps/web/lib/queries/users.ts`) directly, rather than routing through `is_authorized_for_student` — those existing helpers already covered every target shape without an extra admin-client round trip.
> - Post-review hardening added on top of this plan: a rate limit and answer-replay guard on the grading endpoint, a delegate-mode (parent-playing-as-child) fix for `get_assignment_question_detail`, generation rules moved into a Claude `system` prompt (topic is untrusted input), and stricter structural validation on generated multiple-choice/true-false questions.
>
> The design below (data model, RLS posture, review/approve flow) is otherwise accurate to what shipped.

## Context

Educators and Parents currently have no way to give students targeted, custom practice — the only content path is the adaptive engine's shared question bank, sampled randomly per subject/level for everyone. This plan adds an **Assignments** feature: an educator or parent picks a target (a whole class, a hand-picked set of students, one child, or all of their children), a subject, and a topic; Claude generates one shared batch of questions; the adult reviews/edits/approves that batch once; it then becomes visible to every targeted student, each tracked and graded independently.

To keep AI costs and abuse bounded, generation is capped **per adult account per week**, regardless of how many students one generation targets: **1 free generation/week for Educators**, and for **Parents, 1/week free or 3/week if they hold "Ninjademy Pro"** — which is simply the existing paid entitlement (`hasProAccess()` in `apps/web/lib/entitlements.ts`) marketed under that name. No new billing tier or Paddle work is in scope.

This is a greenfield feature — confirmed via repo-wide search that no "assignment" concept, table, or route exists today. Scope is **web only** for v1 (mobile has no UI for this and is explicitly out of scope).

Confirmed product decisions:
- One "generation" = one shared assignment (a batch of ~5-10 questions), not a single question, and **fans out to multiple students in one request** — an educator can target a whole class or a hand-picked set of students; a parent can target one child or all of their children.
- "Ninjademy Pro" = existing `hasProAccess()` entitlement, no new tier.
- Generated questions land in a **draft** state; the adult must review/edit/approve the shared set once before any targeted student sees it — no auto-publish.
- The weekly cap is **per adult account per generation event**, not per student targeted — generating for a class of 30 costs the same 1 quota unit as generating for 1 student.

## Why not reuse existing machinery

- **Not `public.questions` / `get_random_questions()`**: that table feeds the adaptive engine's random sampling for *every* student at a subject/level (migration `034_random_question_selection.sql`). Dumping topic-narrow AI content into it would pollute that shared pool.
- **Not `game_sessions` / `session_questions`**: that machinery is tightly coupled to XP, streaks, level-up, and mastery logic (`subject_levels.consecutive_correct`) via `/api/sessions/[id]/answer`. Assignments are a fixed, curated set with no leveling — pulling this in would drag in ~250 lines of unrelated logic.
- Instead: a small, self-contained set of `assignments` tables, normalized around **one shared question set, many targeted students** (see below) — RLS scoped tightly to (creator adult) + (targeted students), much narrower than the wide-open SELECT policy on `public.questions`.

## Data model (revised for multi-student targeting)

Four tables, not one flat pair — because a question set is now shared by potentially many students, per-student answer state can no longer live inline on the question row (it could when scope was one-student-per-assignment; it can't once one row is read by 30 students):

- **`assignments`** — the shared batch: `id, created_by, subject, topic, grade_label, status ('draft'|'approved'|'archived'), created_at, approved_at, approved_by`. No `student_id` — it's not scoped to one student anymore.
- **`assignment_targets`** — one row per targeted student, created **at generation time** (alongside the draft, not deferred to approval — simpler, and RLS still gates actual visibility on `assignments.status`): `id, assignment_id, student_id, created_at`. `UNIQUE(assignment_id, student_id)`.
- **`assignment_questions`** — shared content only, no per-student fields: `id, assignment_id, position, type, prompt, options, answer, explanation, created_at`. `answer`/`explanation` are never column-GRANTed to `authenticated` (stricter than `public.questions`) — released only via SECURITY DEFINER RPCs, same posture as `049_lock_down_questions_answer_columns.sql`.
- **`assignment_answers`** — per (question, student) answer state: `id, assignment_question_id, student_id, student_answer, is_correct, answered_at`. `UNIQUE(assignment_question_id, student_id)`.

## Implementation

### 1. Migration — `supabase/migrations/079_assignments.sql` (+ `080_fix_delegate_assignment_question_detail.sql`)

Tables and RLS as above. Key functions:

- **`try_consume_assignment_generation(p_max int) RETURNS boolean`** — atomic check-and-increment against a new `assignment_generation_usage(user_id PK, week_start, count, updated_at)` table, keyed to `auth.uid()` (no spoofable param) and `date_trunc('week', now())::date` (ISO Monday-start week, computed in Postgres to dodge client timezone drift). The `INSERT ... ON CONFLICT` row lock serializes concurrent requests from the same adult. Consumed once per generation request regardless of target count.
- **`get_assignment_review_questions(p_assignment_id uuid)`** — full detail (including `answer`/`explanation`) for the creator's review UI only, gated on `a.created_by = auth.uid()`.
- **`get_assignment_question_detail(p_assignment_question_id uuid, p_user_id uuid default null)`** — single-question answer/explanation lookup for grading, gated on caller having a row in `assignment_targets` for that assignment AND `assignments.status = 'approved'`. Mirrors `get_question_detail` (049/056). The `p_user_id` param (added in `080`) is only trusted when the caller is the service-role admin client (delegate/play-as-child mode), same pattern as `056_fix_delegate_question_rpcs.sql`.

RLS summary:
- `assignments`: creator reads any status; a student reads a row only if `status='approved'` AND they have a matching `assignment_targets` row.
- `assignment_targets`: creator reads targets of their own assignments; a student reads their own target row.
- `assignment_questions`: creator reads via `assignments.created_by`; student reads via `assignment_targets` + `assignments.status='approved'` — safe-column grant only (no `answer`/`explanation`).
- `assignment_answers`: creator reads via join (for progress tracking); student reads their own rows. All writes go through the admin client from server routes/actions — no direct client INSERT/UPDATE grant.

### 2. Target resolution + generation — `apps/web/lib/ai-assignments.ts` + `generateAssignment` server action

`generateAssignmentQuestions(subject, gradeLabel, topic, count = 7)` in the new lib file follows the exact prompt/parse/validate shape of `generateRemedialQuestions` (`apps/web/lib/ai-questions.ts`) — Claude call via `getAnthropicClient()`/`AI_MODEL`, markdown-fence strip, `JSON.parse` in `try/catch`, structural validation (type shape, multiple-choice/true-false option sets) — keyed off an adult-chosen `topic`. Returns validated raw objects only (no DB write inside).

`generateAssignment(input)` in `apps/web/lib/actions/assignments.ts` (server action, not an API route):
```ts
{
  subject: Subject;
  topic: string;
  questionCount?: number;
  target:
    | { type: "student"; studentId: string }
    | { type: "students"; studentIds: string[] }   // educator: hand-picked, possibly cross-class
    | { type: "class"; classId: string }            // educator: whole roster
    | { type: "child"; childId: string }            // parent: one child
    | { type: "allChildren" };                       // parent: every child of this parent
}
```

1. `getProfile()` for auth + role; reject if not educator/parent, or if an educator's school is disabled.
2. **Resolve target → concrete `studentId[]`**, reusing existing queries (no new roster/child-lookup logic):
   - `class` → `getRosterForClass(supabase, classId)` (`apps/web/lib/queries/schools.ts`) after confirming the class belongs to the caller's school (`verifyClassOwnership`).
   - `students` → for each id, `verifyStudentAccess(supabase, id, userId)`; reject if any fail.
   - `child` → `verifyChildOwnership(supabase, childId, userId)` (`apps/web/lib/queries/users.ts`).
   - `allChildren` → `getChildren(supabase, userId)` (`apps/web/lib/queries/users.ts`).
   - Reject empty resolved lists.
3. Compute `max = role === "educator" ? 1 : (hasProAccess(entitlement) ? 3 : 1)`; `try_consume_assignment_generation(max)` via the RLS-bound client → reject with "Weekly generation limit reached" if false. **One call here regardless of resolved target-list size.** Runs *after* target authorization, so an unauthorized request never spends the quota.
4. Validate `subject`/`topic`; clamp `questionCount` to 5–10.
5. **Derive `gradeLabel`**:
   - `target.type === "class"` → use that class's own `grade` column directly — matches how a teacher already thinks about the class.
   - Otherwise → look up each resolved student's current level for `subject` (`getSubjectLevel`), average and round, then `getBeltDifficulty()` → same grade-label logic `generateRemedialQuestions` uses. A single-target case trivially reduces to that student's own level.
6. Call `generateAssignmentQuestions`; require at least the configured minimum question count, else fail (quota already spent — accepted v1 tradeoff, flagged not hidden).
7. Via `createAdminClient()`: insert one `assignments` row (`status: 'draft'`), its `assignment_questions` rows, and one `assignment_targets` row per resolved `studentId`.

### 3. Review / approve flow

Assignments are not nested under a single student's page (they can span many students) — top-level routes:

- `apps/web/app/(app)/educator/(dashboard)/assignments/page.tsx` — list assignments created by this educator, each row showing target count and completion (`X of Y answered`). Includes the "Generate new assignment" entry point: pick subject/topic, then a target picker (tab: "Whole class" → class dropdown; tab: "Specific students" → multi-select roster).
- `apps/web/app/(app)/educator/(dashboard)/assignments/[assignmentId]/page.tsx` — draft view: `get_assignment_review_questions` RPC, inline edit per question (prompt/options/answer/explanation), per-question discard, target list, "Approve" button (requires ≥1 remaining question and ≥1 target). Approved assignments render the same page read-only with per-student completion pulled from `assignment_answers`.
- Parent mirror: `apps/web/app/(app)/parent/assignments/page.tsx` and `apps/web/app/(app)/parent/assignments/[assignmentId]/page.tsx`.

Mutations live in `apps/web/lib/actions/assignments.ts` (`"use server"`, shared by both dashboards):
```ts
generateAssignment(input)
updateAssignmentQuestion(assignmentId, questionId, fields)  // prompt/options/answer/explanation
discardAssignmentQuestion(assignmentId, questionId)
discardAssignment(assignmentId)                              // cascades targets + questions
approveAssignment(assignmentId)                              // requires status='draft', >=1 question, >=1 target
```
Each fetches via the RLS-bound client first (creator-only SELECT policy naturally scopes this), confirms `status === 'draft'` before allowing edit/discard, then writes via `createAdminClient()`. Failures return a generic error string, never the raw Postgres error message.

### 4. Student-facing surface — `apps/web/app/(kid)/`

- **Dashboard banner**: in `apps/web/app/(kid)/dashboard/page.tsx`, a query alongside the existing `getAllSubjectLevels`/`getOpenSessions`/`hasPlayedToday` for approved, not-fully-answered assignments, rendered in the same slot as the resume/daily-reminder banners.
- **List** — `apps/web/app/(kid)/assignments/page.tsx`.
- **Play** — `apps/web/app/(kid)/assignments/[assignmentId]/page.tsx`: verifies a matching `assignment_targets` row + `status === 'approved'` (404 otherwise), fetches questions via the safe-column grant only, maps to the existing `ClientQuestion` shape.
- **`apps/web/components/kid/assignment-player.tsx`** — deliberately not `SessionPlayer` (coupled to XP/streaks/level-up). Reuses the presentational `QuestionCard`, local state for index + answers, posts to the answer route.
- **Answer route** `apps/web/app/api/assignments/[id]/answer/route.ts` — `authGameplayRequest`, rate-limited (`answerRateLimit`), confirms target + approved status, replay-guarded (a question is graded once — no resubmission), `get_assignment_question_detail` RPC for grading via `normalizeAnswer`, upserts `assignment_answers`, returns `{ correct, explanation }` only.
- Adult-side completion visibility: review/list pages read `assignment_answers` joined per target student.

### 5. Types — `packages/types/src/index.ts`

`AssignmentStatus`, `AssignmentTargetInput`, `Assignment`, `AssignmentTargetSummary`, `AssignmentQuestionSummary`, `AssignmentGenerationQuota`. `ClientQuestion` (gameplay shape) stays local to `apps/web/lib/questions.ts`, matching its existing precedent.

### 6. Rate-limit summary

Enforced exclusively server-side via `try_consume_assignment_generation` (generation, weekly) and `answerRateLimit` (grading, per-minute burst protection) — never trust a client-displayed "used this week" count as the actual gate. One weekly quota unit per generation request no matter how many students are targeted.

## Out of scope for v1
Mobile app UI, Stripe/Paddle changes, per-target grade personalization within one generated batch, any change to the adaptive engine or mastery/leveling logic.

## Critical files
- `supabase/migrations/079_assignments.sql`, `080_fix_delegate_assignment_question_detail.sql`
- `apps/web/lib/ai-assignments.ts`
- `apps/web/lib/actions/assignments.ts`
- `apps/web/lib/queries/assignments.ts`
- `apps/web/app/(app)/educator/(dashboard)/assignments/{page.tsx,[assignmentId]/page.tsx}`
- `apps/web/app/(app)/parent/assignments/{page.tsx,[assignmentId]/page.tsx}`
- `apps/web/app/(kid)/assignments/{page.tsx,[assignmentId]/page.tsx}`
- `apps/web/app/api/assignments/[id]/answer/route.ts`
- `apps/web/components/kid/assignment-player.tsx`
- `apps/web/components/assignments/{assignment-review-list.tsx,assignment-targets-progress.tsx}`
- `packages/types/src/index.ts`

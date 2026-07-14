# Wire Certificates to Real Data — Implementation Plan

## Context

A previous pass shipped a static "Certificate of Completion" design (`docs/certificate-of-completion.md`): a `Certificate` component (student name, belt, subject, date) and an admin-gated `/admin/certificates` page rendering 5 hardcoded mock samples for visual review. That data is fake — no real student has ever "earned" one of these certificates in the database.

This pass wires it to reality: every time a student crosses into a new belt in a subject, a permanent certificate record is logged (full history, not just current rank — a student keeps certificates for belts they've since passed). Parents get a link from their child's dashboard view to a new page showing that child's real certificates. The admin page also gets wired to real data, with a student picker (replacing the mock samples).

This is independent of the existing Black-Belt-only `black_belt_achievements` table (which powers the unrelated Hall of Fame feature) — that table, its RPC, and its UI are untouched.

## Data model

**New migration** `supabase/migrations/057_belt_achievements.sql` (next number after `056`):

```sql
CREATE TABLE public.belt_achievements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject     subject NOT NULL,
  belt_index  SMALLINT NOT NULL CHECK (belt_index BETWEEN 0 AND 9),
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, subject, belt_index)
);

CREATE INDEX ON public.belt_achievements (user_id, achieved_at DESC);

ALTER TABLE public.belt_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "belt_achievements: own rows" ON public.belt_achievements
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "belt_achievements: parent can read children" ON public.belt_achievements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.belt_achievements FROM authenticated;
```

**Why this RLS shape, not the `black_belt_achievements` shape:** `black_belt_achievements` was designed as a *public* record (any authenticated user could read it, for the Hall of Fame) and had to be locked down later (`052`) because that broad policy leaked opted-out families' data. A belt certificate is a *private per-family* record from day one — the correct precedent is `subject_level_resets` (migration `036`), which uses ordinary `auth.uid()`-scoped RLS: "own rows" (self) + "parent can read children" (EXISTS join on `parent_id`). Unlike `subject_level_resets`, there's no legitimate self-INSERT case here (a belt is only ever crossed by server-computed level-up logic), so writes are revoked outright rather than partially allowed — following the same "lock down at the DB level, verify in app code" convention already used for `subject_levels` (`050`) and `session_questions` (`051`). `UNIQUE(user_id, subject, belt_index)` is the key structural difference from `black_belt_achievements`' `UNIQUE(user_id, subject)` — that constraint was Black-Belt-only-by-construction; this one allows one permanent row per belt per subject per student.

## Answer route — generalize belt-up detection

`apps/web/app/api/sessions/[id]/answer/route.ts`, inside the existing `if (leveledUp)` block (~line 193): add a second, independent hook alongside the untouched Black-Belt-only block — do not modify `justReachedBlackBelt` or its upsert:

```ts
const newBeltIndex = getBeltIndexForLevel(newLevel);
const beltCrossed = newBeltIndex > getBeltIndexForLevel(currentLevel);

if (beltCrossed) {
  after(async () => {
    const { error } = await createAdminClient()
      .from("belt_achievements")
      .upsert(
        { user_id: userId, subject: session.subject, belt_index: newBeltIndex },
        { onConflict: "user_id,subject,belt_index", ignoreDuplicates: true }
      );
    if (error) console.error("belt_achievements upsert failed:", error.message);
  });
}
```

Since `newLevel` only ever increments by exactly 1 per request, at most one belt boundary can be crossed per event — no loop needed. `upsert` + `ignoreDuplicates` matches the existing `black_belt_achievements` call for the same reason: `after()` callbacks aren't guaranteed exactly-once, and the unique constraint makes a duplicate a silent no-op.

## Query helpers — new file `apps/web/lib/queries/certificates.ts`

Two functions, both mapping DB rows to `CertificateProps` (imported from `apps/web/components/certificate/certificate.tsx`) via `BELTS[belt_index]`:

- `getCertificatesForChild(supabase, childId, studentName)` — caller-scoped client (RLS enforces "own rows"/"parent can read children"); used by the parent page. Caller must already have verified ownership via `verifyChildOwnership` first (same convention as every other per-child query in this codebase), the RLS policy is defense-in-depth, not the only guard.
- `getAllCertificatesByStudent(admin, studentIds)` — service-role client, returns a `Map<userId, rows[]>` for every student in one query; used by the admin picker. Preloading every student's full list up front (rather than fetching on selection) matches `AdminUsersSplitView`'s established pattern exactly, and is justified by scale: `belt_achievements` is capped at 50 rows/student (5 subjects × 10 belts), unlike open-ended tables like session history.

## Parent page — new nested route

`apps/web/app/(app)/parent/children/[childId]/certificates/page.tsx` — first page ever nested under the `[childId]` dynamic segment (every existing nested dynamic-segment sub-route in this repo is an API route, not a page). Auth gate modeled exactly on the existing Edit page (`apps/web/app/(app)/parent/children/[childId]/page.tsx`): `getUser()` → redirect `/` if unauth → `verifyChildOwnership(supabase, childId, user.id)` → redirect `/parent/dashboard` if not owned → fetch child's `name` → `getCertificatesForChild(...)` → render each certificate with the existing `Certificate` + `CertificatePrintButton` components (same stacked-list shape as the admin page today).

**Link placement:** `apps/web/app/(app)/parent/dashboard/page.tsx` already has an "Edit" link to `/parent/children/${childId}` in the per-child action row (~line 138). Add a "Certificates" link right next to it, same styling, pointing to `/parent/children/${childId}/certificates`.

## Admin page — real data + student picker

Rewrite `apps/web/app/(app)/admin/certificates/page.tsx`: fetch `getAllUsers(admin)` (existing helper), filter to `role === "student"`, fetch `getAllCertificatesByStudent(admin, studentIds)`, convert the returned `Map` to a plain object (Server→Client Component props can't carry a `Map`), pass both to a new client component.

New `apps/web/components/admin/admin-certificates-split-view.tsx` — follows `AdminUsersSplitView`'s exact established shape (search input + scrollable list on the left in a `md:grid-cols-[260px_1fr]` layout, `useState` for query/selection, client-side filter, no new data-fetching pattern introduced): left panel lists students (name + certificate count), right panel renders the selected student's certificates via `Certificate` + `CertificatePrintButton`.

## Fate of `mock-certificates.ts`

Keep `apps/web/components/certificate/mock-certificates.ts` as-is, just remove its two imports (from the rewritten admin page — confirm no other page uses it). It's still valuable as hand-crafted fixture data (covers all 5 subjects across a spread of belts) for future component/unit tests, even once no live route imports it.

## Explicit non-goals

- `apps/mobile` is untouched (confirmed no equivalent certificates screen exists there).
- `black_belt_achievements` / Hall of Fame code, migrations, and UI are untouched — the new hook is added independently alongside the existing one.
- No new npm dependencies.

## Verification

1. Apply the migration to the dev Supabase instance (per `db-changes-via-migrations-only` convention — never applied directly, and per `ci-migration-before-e2e`, land it on `dev` before any dependent code needs it live for E2E).
2. Add unit tests: extend `apps/web/__tests__/api/answer.test.ts` (alongside the existing `"leveling up from 90 to 91 records a black_belt_achievements row"` test) with a case asserting a `belt_achievements` upsert fires on any belt boundary (e.g. level 10→11, White→Yellow) and does *not* fire on a same-belt level-up (e.g. 11→12). Add `apps/web/__tests__/lib/queries/certificates.test.ts` modeled on the existing `admin.test.ts`.
3. Manually: play through a session as a test student until a belt boundary is crossed, confirm a `belt_achievements` row appears; sign in as that student's parent, open their dashboard, click the new "Certificates" link, confirm the certificate renders with the real name/belt/subject/date; sign in as admin, open `/admin/certificates`, search for the same student, confirm the same certificate appears there too.
4. Run `npm run typecheck`, `npm run lint`, and the existing unit test suite.
5. Confirm non-owning parents are redirected away from another family's `/parent/children/[childId]/certificates` (ownership-check regression test, same pattern as the Edit page already relies on).

# Pro-gated starting belt picker for parent-created children

## Context

The just-shipped educator feature lets a school admin/teacher pick a
per-subject starting belt when creating a student (`docs/starting-belts-class-grade-division.md`,
PR #411). Parents have no equivalent today — `createChildAccount()`
(`apps/web/app/(app)/parent/actions.ts`) never touches `subject_levels`, so
every parent-created child always starts at White Belt Level 1, same as the
pre-#411 school gap.

The ask: give parents the same per-subject starting-belt picker, but gate it
behind an active Ninjademy Pro subscription — confirmed **per-subject**
(mirroring the school flow exactly), not a single belt applied to all
subjects. This reuses almost all of the belt infrastructure built for
schools; the new piece is the entitlement gate, which must be enforced
**server-side** (never trust the client-rendered form alone — a non-Pro
parent could otherwise call the server action directly with a forged
`startingLevels` payload).

## Implementation

### 1. `apps/web/app/(app)/parent/children/new/page.tsx` — fetch Pro status

Currently has zero entitlement awareness. Add the same fetch pattern already
used in `apps/web/app/(app)/parent/settings/page.tsx:20-26`:

```ts
import { getProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { getEntitlement } from "@/lib/queries/users";
import { isBillingEnabled, hasProAccess } from "@/lib/entitlements";
import { redirect } from "next/navigation";

const profile = await getProfile();
if (!profile) redirect("/");
const entitlement = isBillingEnabled() ? await getEntitlement(createAdminClient(), profile.id) : null;
const hasPro = entitlement !== null && hasProAccess(entitlement);
```

`getEntitlement(admin, profile.id)` hits the parent's own row directly (no
`parent_id`, `role: "parent"` — the simple branch in `getEntitlement`, no RPC
hop). Pass `hasPro` down to `<CreateChildForm hasPro={hasPro} ... />`.

### 2. `apps/web/components/parent/create-child-form.tsx` — conditional belt picker

Add a `hasPro: boolean` prop. When true, render the identical belt-select
grid already shipped in `apps/web/components/educator/single-add-student-form.tsx:105-131`
(same `SUBJECTS`/`SUBJECT_CONFIG` loop, `BELTS.map` options, `DEFAULT_BELT_INDICES`
state, `levelForBeltIndex` conversion at submit) — copy the block verbatim,
adapted to this form's existing `inputClass`/state style. When `hasPro` is
false, render nothing extra (no picker, no upsell copy needed — out of scope
here, keep this change minimal).

On submit, when `hasPro`, build `startingLevels` the same way as the
educator form and pass it as a new trailing argument to `createChildAccount`.
When not Pro, pass `undefined` (or omit — the picker state doesn't exist for
non-Pro parents in the first place).

### 3. `apps/web/app/(app)/parent/actions.ts` — `createChildAccount`: new param + server-side re-check

```ts
import type { Subject } from "@ninjademy/types";
import { getEntitlement } from "@/lib/queries/users";
import { isBillingEnabled, hasProAccess } from "@/lib/entitlements";
import { upsertSubjectLevel } from "@/lib/queries/subject-levels";

export async function createChildAccount(
  name: string,
  username: string,
  password: string,
  birthMonth?: number,
  birthYear?: number,
  consentToken?: string,
  recoveryEmail?: string,
  startingLevels?: Partial<Record<Subject, number>>
): Promise<{ error: string | null }> {
  ...
```

After the existing `profile.role !== "parent"` check, **re-verify Pro
server-side** before honoring `startingLevels` — never trust the client:

```ts
if (startingLevels && Object.keys(startingLevels).length > 0) {
  const entitlement = isBillingEnabled() ? await getEntitlement(admin, profile.id) : null;
  if (!entitlement || !hasProAccess(entitlement)) {
    startingLevels = undefined; // silently ignore rather than error — the
    // form shouldn't have sent this, but a stale client sending it after a
    // subscription lapsed is a benign race, not a real forgery worth
    // surfacing as a hard error to a legitimate parent.
  }
}
```

(`admin` is already created earlier in the function via `createAdminClient()`
— reuse it, `getEntitlement` accepts any `DBClient`-shaped client.)

Then, after the existing `users` UPDATE succeeds (mirrors
`createStudentAccountCore`'s belt-seeding block in
`apps/web/app/(app)/educator/actions.ts:124-133` exactly):

```ts
if (startingLevels) {
  for (const [subject, level] of Object.entries(startingLevels) as [Subject, number][]) {
    if (level <= 1) continue;
    const { error } = await upsertSubjectLevel(authData.user.id, subject, level, 0);
    if (error) console.error(`Failed to seed starting belt for ${subject}`, error);
  }
}
```

Same best-effort posture as the educator flow — never blocks/rolls back
account creation on a belt-seed write failure.

### Not in scope

- No migration — reuses the existing `subject_levels` table and
  `upsertSubjectLevel` primitive as-is.
- No changes to `apps/web/lib/entitlements.ts`, `apps/web/lib/belts.ts`, or
  `apps/web/lib/queries/subject-levels.ts` — every primitive needed already
  exists from the billing system and the school-belt feature.
- No upsell/marketing copy for non-Pro parents on this form (e.g. "Upgrade to
  set a starting belt") — out of scope unless requested; the picker simply
  doesn't render for them, matching "minimum code that solves the problem."

## Verification

- `npx tsc --noEmit`, `npx eslint` (targeted files), `npx vitest run` in `apps/web`.
- **`apps/web/__tests__/actions/parent-actions.test.ts`** (check if it
  exists; extend or create): `createChildAccount` seeds belts for a Pro
  parent (mock `getEntitlement`/`hasProAccess` path returning active), silently
  drops `startingLevels` for a free parent even if supplied (proves
  server-side enforcement isn't just client-side), skips level-1 entries,
  and doesn't fail account creation when a belt-seed write errors — mirror
  the equivalent `educator-actions.test.ts` cases added in PR #411.
- **`apps/web/__tests__/components/parent/create-child-form.test.tsx`**
  (check if it exists; extend or create): belt selects render only when
  `hasPro` is true; hidden when false; submitting includes `startingLevels`
  only in the Pro case.
- No browser available in this sandbox — flag that manual verification (a
  Pro parent sees and can use the belt picker; a free parent doesn't see it;
  a free parent's forged request is silently ignored server-side) should
  happen in a running `npm run dev:web` session before merge.

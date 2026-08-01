# Product Tours (driver.js): Educator + Parent Onboarding

Plan for adding interactive, guided product tours to the educator and parent
dashboards using [driver.js](https://driverjs.com/) (current published
version `1.8.0`). Today, onboarding is limited to a static `OnboardingChecklist`
card (localStorage-only, dismiss-forever) that links out to a Help/FAQ page —
there's no interactive walkthrough that shows *where* things are on first use.
This adds one tour per dashboard, auto-started once per user and replayable
on demand, built so future per-feature tours (Phase 2/3) can be added without
another migration.

**New dependency**: `driver.js` will be added to `apps/web/package.json`. Per
this repo's "never introduce new dependencies without approval" rule, this is
flagged explicitly here and should be called out again in the PR description.

---

## Key decisions

- **Persistence**: a single `completed_tours text[]` column on `public.users`
  — not one column per tour. Tours are an open-ended, growing set (unlike the
  existing one-column-per-toggle precedents `theme`, `hints_disabled`,
  `weekly_report_opt_in`), so a flat array needs exactly one migration ever;
  each new tour just adds a new string id. Mirrors the incremental-grant
  pattern from `058_weekly_report_opt_in.sql` / `059_hints_disabled.sql`
  rather than rewriting the table-wide RLS/grants.
- **Trigger**: auto-start once, gated on `!completed_tours.includes(tourId)`,
  plus an always-visible "↻ Take a tour" replay button.
- **Empty vs. populated dashboard state**: each tour is a single logical tour
  whose step array is *computed* from dashboard data (`hasClasses` /
  `hasChildren`), so driver.js never tries to anchor to a selector missing
  from the DOM. A brand-new educator/parent with no classes/children yet gets
  a short 2-step tour (the "create your first..." CTA + the help link);
  replaying after they add data shows the full step set. Trade-off: a user
  who saw the short empty-state variant on auto-start won't automatically see
  the fuller one later — mitigated by the manual replay button always
  recomputing steps from current state.
- **Styling**: reuse existing design tokens (`--color-kid-surface`,
  `--kid-border-strong`, `--kid-radius-card`, the `ring-brand-400`
  focus-visible style) via a CSS override scoped to a custom `popoverClass`,
  not inline Tailwind classes — driver.js renders its popover outside React,
  so Tailwind's JIT can't see class strings handed to a plain JS config
  object.
- **Manual replay placement**: a standalone button rendered directly in each
  dashboard page, just below `OnboardingChecklist` — not inside the checklist
  itself (which unmounts entirely once dismissed) and not in the shared nav
  (whose other subroutes, e.g. `/educator/settings`, don't have this tour's
  target elements).

---

## Files to create

| File | Purpose |
|---|---|
| `supabase/migrations/075_tour_progress.sql` | `ALTER TABLE users ADD COLUMN completed_tours text[] NOT NULL DEFAULT '{}'` + `GRANT UPDATE (completed_tours)` |
| `apps/web/lib/tours/types.ts` | `TourId` union (`"educator-dashboard" \| "parent-dashboard"`); re-exports driver.js's own `DriveStep` type rather than duplicating it |
| `apps/web/lib/tours/educator-dashboard.ts` | `getEducatorDashboardTourSteps({ hasClasses })` — pure function returning `DriveStep[]` |
| `apps/web/lib/tours/parent-dashboard.ts` | `getParentDashboardTourSteps({ hasChildren })` — same shape |
| `apps/web/components/product-tour.tsx` | `useProductTour(tourId, steps)` hook + `ProductTour` client component wrapping `driver()`. Both the auto-start effect and the manual replay button consume the same hook, so there's exactly one driver.js config per tour |
| `apps/web/components/product-tour.css` | Scoped overrides for driver.js's popover DOM, keyed to a `ninjademy-tour-popover` class, using the tokens above |
| `apps/web/__tests__/actions/tour-actions.test.ts` | Unit tests for `markTourComplete` (dedup on repeat calls, no-op when signed out) |
| `apps/web/__tests__/lib/tours/educator-dashboard.test.ts` | Step-array shape tests (selector strings present, no duplicates) |
| `apps/web/__tests__/lib/tours/parent-dashboard.test.ts` | Same, parent |
| `apps/web/e2e/product-tour.spec.ts` | Auto-start on first visit, dismiss persists across reload, manual replay works independent of completion state, empty-state anchors correctly |

## Files to modify

| File | Change |
|---|---|
| `apps/web/package.json` | Add `driver.js` dependency |
| `apps/web/lib/auth.ts` | Add `completed_tours` to `PROFILE_COLUMNS` (line 45-46) and to the `UserProfile` type (line 7-30) |
| `apps/web/app/(app)/actions.ts` | Add `markTourComplete(tourId: TourId)` server action, mirroring `updateTheme` (line 16) |
| `apps/web/app/(app)/educator/(dashboard)/dashboard/page.tsx` | Add `data-tour="create-class-cta" \| "new-class-link" \| "class-grid"` attributes; render `ProductTour` + the "Take a tour" button below `OnboardingChecklist`, in both the empty and populated branches |
| `apps/web/app/(app)/parent/dashboard/page.tsx` | Same, with `data-tour="add-child-cta" \| "add-child-link" \| "child-progress" \| "privacy-controls"` |
| `apps/web/components/educator/educator-nav.tsx` | Add `data-tour="educator-nav"` on `<nav>`, `data-tour="help-link"` on the Help tab link |
| `apps/web/components/parent/parent-nav.tsx` | Same, parent |

---

## Implementation notes

### Migration — `075_tour_progress.sql`

```sql
-- Tracks which product tours (driver.js) a user has completed/dismissed, so
-- each auto-starts at most once per user. An open-ended set, not one column
-- per tour, since more per-feature tours are expected later.
ALTER TABLE public.users ADD COLUMN completed_tours TEXT[] NOT NULL DEFAULT '{}';
GRANT UPDATE (completed_tours) ON public.users TO authenticated;
```

No RLS policy change needed — the existing "users: own row" policy already
covers this column; only the incremental column grant is required, same as
migrations 058/059.

### Server action — `apps/web/app/(app)/actions.ts`

Mirrors `updateTheme`'s existing shape:

```ts
export async function markTourComplete(tourId: TourId) {
  const user = await getUser();
  if (!user) return;
  const profile = await getProfile();
  const next = Array.from(new Set([...(profile?.completed_tours ?? []), tourId]));
  const supabase = await createClient();
  await supabase.from("users").update({ completed_tours: next }).eq("id", user.id);
}
```

Read-then-write is intentional and sufficient here: this is a low-frequency,
low-stakes write (fires once per tour per user), and gating only checks
*membership* in the array, not count, so a duplicate id from a race is
harmless. No atomic SQL array-append function needed.

### Auto-start gating

Computed server-side in each dashboard page, which already has `profile` in
hand — no new data fetch:

```ts
const tourAutoStart = !profile.completed_tours.includes("educator-dashboard");
```

Pass `tourAutoStart` and `hasClasses`/`hasChildren` down to `<ProductTour
tourId="educator-dashboard" steps={...} autoStart={tourAutoStart} />`.
`ProductTour` imports and calls `markTourComplete(tourId)` itself (rather
than receiving a bound server action as a prop from the Server Component) —
simpler, and avoids passing a `.bind()`'d server action reference across the
server/client boundary to be invoked later from a non-React callback, which
turned out not to fire reliably (see "Known issue" below).

### driver.js config (shared, defined once in `product-tour.tsx`)

`showProgress: true`, `allowClose: true`, `overlayOpacity: 0.7`,
`stagePadding: 6`, `stageRadius: 8`, `popoverClass: "ninjademy-tour-popover"`.
`onDestroyed` calls `markTourComplete(tourId)` — it fires on every exit path
(Done, ×, Escape), so closing counts as "seen," matching
`OnboardingChecklist`'s own dismiss contract.

### Known issue: bound server action as a prop didn't fire

The first implementation passed `onComplete={markTourComplete.bind(null,
tourId)}` down from the Server Component as a prop, invoked later from
driver.js's `onDestroyed` callback (a plain DOM event listener, entirely
outside React's render/event system). In CI e2e runs this reliably closed
the popover but never actually sent the network request for the server
action — no error, no rejection, just silently no-op. Importing the action
directly into the client component and calling it there instead resolved it
and is also simpler. If a future tour needs to pass a *different* callback
per instance, prefer this direct-import pattern over binding-and-passing.

### CSS scoping

Import `driver.js/dist/driver.css` once in `product-tour.tsx`, then
`product-tour.css` immediately after, overriding `.ninjademy-tour-popover`
and its child classes (`.driver-popover-title`, `.driver-popover-description`,
`.driver-popover-next-btn`, `.driver-popover-done-btn`) with the existing
`--color-kid-*` / `--kid-radius-*` tokens, and a `focus-visible` outline
matching the app's `ring-brand-400` convention.

### Tour step definitions

Pure functions taking the minimal state needed to branch empty/populated:

```ts
// lib/tours/educator-dashboard.ts
export function getEducatorDashboardTourSteps({ hasClasses }: { hasClasses: boolean }): DriveStep[] {
  if (!hasClasses) {
    return [
      { element: '[data-tour="create-class-cta"]', popover: { title: "Create your first class", description: "…" } },
      { element: '[data-tour="help-link"]', popover: { title: "Need help?", description: "…" } },
    ];
  }
  return [
    { element: '[data-tour="new-class-link"]', popover: { title: "Add another class", description: "…" } },
    { element: '[data-tour="class-grid"]', popover: { title: "Your classes", description: "…" } },
    { element: '[data-tour="educator-nav"]', popover: { title: "Get around", description: "…" } },
    { element: '[data-tour="help-link"]', popover: { title: "Help & FAQ", description: "…" } },
  ];
}
```

`getParentDashboardTourSteps({ hasChildren })` follows the same shape,
targeting the "add first child" CTA, child selector, progress section,
privacy controls, nav, and help link.

Selectors use `data-tour="..."` attributes added directly to target JSX
elements — not existing classnames (Tailwind utility soup, will drift) or ids
(don't exist today).

### Manual replay button

Rendered in each dashboard page, directly below `OnboardingChecklist`:

```tsx
<button
  onClick={() => start()}
  className="text-xs text-brand-400 hover:text-brand-300 transition-colors w-fit rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
>
  ↻ Take a tour
</button>
```

`start()` comes from the same `useProductTour(tourId, steps)` hook instance
used for auto-start, so there's one driver.js config per tour regardless of
how it's triggered.

---

## Testing plan

**Vitest (unit)** — `apps/web/__tests__/`:
- `actions/tour-actions.test.ts`: `markTourComplete` reads the profile,
  dedup-appends to `completed_tours`, and no-ops when signed out.
- `lib/tours/educator-dashboard.test.ts` / `parent-dashboard.test.ts`:
  step-array shape checks (right selectors, no duplicate `element` values)
  for both the empty and populated variants.

**Playwright (e2e)** — `apps/web/e2e/product-tour.spec.ts`, following the
existing `onboarding.spec.ts` structure (`AUTH_STATE_FILE`, chromium-only,
skips without `TEST_USER_EMAIL`/`SUPABASE_SERVICE_ROLE_KEY`):
- First dashboard visit (with `completed_tours` reset via the service-role
  client) shows the driver.js popover.
- Clicking "Done"/× hides it, and a reload does not show it again (confirms
  persistence round-tripped, not just client state).
- "Take a tour" re-opens the popover even after completion is recorded.
- Educator-only: a school with zero classes anchors to the empty-state CTA
  without a "element not found" hang.

**Not practical to automate** — manually verify in-browser: driver.js's own
overlay/highlight positioning, popover placement flipping near viewport
edges, scroll-into-view behavior, and visual correctness of the CSS token
overrides in both light and dark mode. Verify in Chrome/Safari at
375px/768px/1280px and note it in the PR description.

---

## Verification

1. `npm run typecheck` and `npm run lint` from repo root.
2. `cd apps/web && npx vitest run __tests__/actions/tour-actions.test.ts __tests__/lib/tours/*.test.ts`
3. Merge the migration to `dev` and let `deploy-dev.yml` apply it (DB changes
   go through CI, never applied manually) — confirm via Supabase Dashboard
   that `users.completed_tours` exists with the right default/grant.
4. `cd apps/web && npm run test:e2e -- product-tour.spec.ts`
5. Manual browser check per the "not practical to automate" list above.

# Certificate of Completion — Implementation Plan

## Context

Ninjademy tracks per-subject progress as a numeric level (1–100), which maps to one of 10 fixed belts (White → Black Belt, `apps/web/lib/belts.ts`). There is currently no way to produce a printable "certificate of completion" showing a student's name, the belt they earned, and the subject — this is a net-new capability with zero existing infrastructure to build on (no certificate/achievement/badge system beyond the Black-Belt-only `black_belt_achievements` table, no PDF/print CSS anywhere in the repo).

This pass is scoped to **design + sample review only**: build the real visual template as in-app code, populate it with 5 mock sample certificates spanning all 5 subjects and a range of belts, and expose them on an admin-gated page for visual review. Wiring the feature to live student data (admin-triggered generation, or auto-issue on belt-up) is an explicitly separate follow-up once the design is approved. Export is via the browser's native print (`window.print()` + `@media print` CSS) — no new dependencies, per the repo's hard rule against adding dependencies without approval. No DB/migration changes are needed since sample data is hardcoded, not queried.

## Files

**New:**
- `apps/web/components/certificate/mock-certificates.ts` — 5 hardcoded sample records.
- `apps/web/components/certificate/certificate.tsx` — the visual template (server component, no interactivity).
- `apps/web/components/certificate/certificate-print-button.tsx` — client component, the only interactive piece.
- `apps/web/app/(app)/admin/certificates/page.tsx` — admin-gated review page listing the 5 samples.

**Edited:**
- `apps/web/app/globals.css` — append a `@media print` block.
- `apps/web/components/admin/admin-nav.tsx` — add a `Certificates` tab.

A new `components/certificate/` domain folder (rather than `components/admin/`) is used because the template itself is domain-agnostic — it will eventually render from a parent/kid-facing "my certificates" view too (per the confirmed follow-up), so it shouldn't live nested under the admin-only component tree.

## Component design

`Certificate` props take the full domain objects, not loose primitives, so the component is the single source of truth for how a belt/subject renders (no risk of a caller passing mismatched label/icon/color):

```ts
interface CertificateProps {
  id: string;          // drives the DOM id used by print targeting
  studentName: string;
  subject: Subject;     // from @ninjademy/types — used to pull SUBJECT_CONFIG icon/label/color
  belt: Belt;            // from lib/belts.ts — name, hex, swatch, description all available
  dateEarned: string;    // ISO date, formatted with a long-form Intl/toLocaleDateString at render
}
```

Layout: landscape, US-Letter aspect ratio, styled with inline `style={{...}}` + the existing `--color-kid-*` / `--kid-*` CSS custom properties (matching the repo's established idiom — no shared `<Card>` component exists, every feature area hand-rolls these). Structure top to bottom:
1. Small header: existing `/brand/mochi-logo.svg` (same `next/image` usage as `belt-up-modal.tsx:72`) + "NINJADEMY" wordmark.
2. Title: "Certificate of Completion", bold, uppercase, `var(--font-kid)`.
3. Body: "This certifies that" → student name (large, prominent) → "has earned the rank of" → a belt-colored pill badge with `belt.name` (background `belt.hex` or `belt.swatch`, text color via existing `readableTextOn(belt.hex)` helper) → "in" → subject row using `SUBJECT_CONFIG[subject].Icon` + `.label` + `.textColor`.
4. Footer: formatted `dateEarned` on the left, a small decorative seal (mochi logo in a `belt.hex`-ringed circle) on the right.

Belt color stays restrained to the badge/seal ring, never a full background wash, consistent with how belt color is used elsewhere (e.g. `subject-level-grid.tsx` pill, `hall-of-fame-list.tsx`).

## Print strategy

No existing `@media print` styles exist in this repo (confirmed by search) — this is net new, appended to `globals.css`:

```css
@media print {
  @page { size: letter landscape; margin: 0.4in; }
  body * { visibility: hidden; }
  [data-certificate-print-target="true"],
  [data-certificate-print-target="true"] * { visibility: visible; }
  [data-certificate-print-target="true"] {
    position: absolute; inset: 0; width: 100%; height: auto;
  }
  .certificate-surface {
    box-shadow: none !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
```

Printing exactly one certificate out of several shown on the review page: `Certificate` renders its frame with `id={`certificate-${id}`}` and `className="certificate-surface"`, with no print-target attribute by default. `CertificatePrintButton` (`"use client"`, takes `certificateId`) on click: clears any previously-armed `data-certificate-print-target` attribute, sets it on the matching certificate's element by id, then calls `window.print()`. The `visibility:hidden`/`visibility:visible` pair is the standard "print only this subtree" technique — no `afterprint` cleanup is needed since the attribute is inert outside `@media print`. `print-color-adjust: exact` is required because browsers strip background colors by default when printing — without it the belt badge and seal would render blank.

## Admin route

`apps/web/app/(app)/admin/certificates/page.tsx` copies the auth-gate boilerplate already used in `apps/web/app/(app)/admin/settings/page.tsx:6-9` (`getProfile()` → redirect `/` if unauth, redirect `/dashboard` if not admin), then maps the 5 mock entries into stacked sections (`<Certificate {...sample} />` + `<CertificatePrintButton certificateId={sample.id} />` beneath each), using the existing admin button classes from `admin-settings-form.tsx` (`primaryBtn` Tailwind string) rather than the kid-facing `KidButton`.

Add one line to `apps/web/components/admin/admin-nav.tsx`'s `TABS` array: `{ href: "/admin/certificates", label: "Certificates" }`.

## Sample data (5 entries — all 5 subjects, belt range Yellow → Black)

```ts
[
  { id: "sample-1", studentName: "Ava Chen",      subject: "math",    belt: "Yellow Belt", dateEarned: "2026-02-10" },
  { id: "sample-2", studentName: "Marcus Diallo", subject: "reading", belt: "Orange Belt",  dateEarned: "2026-03-22" },
  { id: "sample-3", studentName: "Priya Patel",   subject: "science", belt: "Purple Belt",  dateEarned: "2026-05-01" },
  { id: "sample-4", studentName: "Jonah Reyes",   subject: "coding",  belt: "Brown Belt",   dateEarned: "2026-06-14" },
  { id: "sample-5", studentName: "Sofia Nguyen",  subject: "writing", belt: "Black Belt",   dateEarned: "2026-07-01" },
]
```

Belt objects are looked up from `BELTS` in `lib/belts.ts` by name (not duplicated hex values), keeping mock data honest against the single source of truth.

## Sequencing

1. `mock-certificates.ts` (pure data, no dependents)
2. `certificate.tsx`
3. `certificate-print-button.tsx`
4. `@media print` block in `globals.css`
5. `admin/certificates/page.tsx`
6. `admin-nav.tsx` tab addition (last, once the route exists)

## Verification

1. `cd apps/web && npm run dev:web`, sign in as an admin user, navigate to `/admin/certificates`.
2. Visually confirm all 5 samples render correctly — check belt badge colors/contrast (especially Black Stripe's diagonal swatch isn't used here, but verify Black Belt's black-on-dark badge is legible), subject icons/colors match `SUBJECT_CONFIG`, and layout holds up in both light and dark mode (toggle theme).
3. Click each sample's Print button, confirm the browser print preview shows only that one certificate, in landscape, with belt/subject colors intact (not stripped to grayscale/blank).
4. Run `npm run typecheck` and `npm run lint` from repo root.
5. Confirm non-admin users are redirected away from `/admin/certificates` (existing gate pattern, but verify it applies to the new route).

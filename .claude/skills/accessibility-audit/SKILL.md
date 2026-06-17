---
name: accessibility-audit
description: Use this skill whenever the user wants to audit, check, or improve accessibility (a11y) of the web app — triggers include "accessibility audit", "a11y check", "is this keyboard accessible", "WCAG", "screen reader", "focus ring", "aria", or a request to review a component/page for accessibility. Produces a findings report (file:line, severity, fix) grounded in this repo's conventions, and applies fixes when asked. Scope is apps/web (Next.js + Tailwind); see the Mobile note for React Native.
---

Audit the **keyboard-first, dark-theme** web app for accessibility. Report findings as a table — `file:line` · severity (blocker / high / medium) · the concrete fix — then apply fixes only when the user approves. Prefer the project's existing patterns over inventing new ones; the canonical design rules live in `DESIGN.md` (repo root).

## Step 1: Run the automated gate first

`jsx-a11y` (recommended ruleset) is already enforced in `apps/web/eslint.config.mjs`. Start every audit with it — it catches the cheap, high-confidence issues:

```bash
cd apps/web && npx eslint .
```

Report every `jsx-a11y/*` finding (missing label association, invalid aria props, role without required props, redundant roles, etc.) and fix at the source — e.g. associate a `<label>` with its input via `htmlFor`/`id`, not by nesting assumptions.

## Step 2: Keyboard operability + focus

The app is **keyboard-first** — every interactive element must be reachable by `Tab` and operable by `Enter`/`Space`, in a logical order.

- **Real semantic elements.** Flag any `onClick` on a `<div>`/`<span>` — it isn't keyboard-reachable. Convert to `<button>`/`<a>`, or add `role` + `tabIndex={0}` + a key handler. Grep: `grep -rn "onClick" apps/web/components apps/web/app | grep -iE "<div|<span"`.
- **Visible focus ring on every interactive element.** The canonical pattern is `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400` (links/inline targets add `rounded-sm` so the ring has a shape). Flag any `<button>`/`<a>`/`<input>` lacking it. Grep candidates: `grep -rn "<button\|<Link\|<a \|<input" apps/web/components` then check each for `focus-visible:ring`.
- **Custom widgets need ARIA.** Match the existing pattern in `components/game/question-card.tsx` (`role="radio"` + `aria-checked` inside a labeled `<fieldset>`). Any custom control built from non-native markup needs equivalent role/state/keyboard support.

## Step 3: Screen-reader semantics

- Inputs have an associated label (or `aria-label` where no visible label exists).
- Images/icons: decorative SVGs are `aria-hidden`; meaningful ones have a text alternative.
- Status/feedback that appears dynamically (answer correct/incorrect, errors) should be announced — prefer an `aria-live` region or `role="alert"` for error text.
- Headings form a logical outline (one `h1` per page, no skipped levels).

## Step 4: Color & contrast (dark theme)

Colors come from `@theme` tokens in `apps/web/app/globals.css` — `brand-*` (green), `accent` (amber), `error` (#f87171), neutrals on `#0f0f0f`. Do **not** introduce raw Tailwind palette classes (see DESIGN.md). Check:

- Text meets **WCAG AA** (4.5:1 normal, 3:1 large) against its dark surface. Watch low-contrast greys like `text-neutral-500` on `#0a0a0a`.
- Meaning is never conveyed by color alone (e.g. correct/incorrect also has text/icon, not just green/red).

## Step 5 (optional): Automated scan with axe

For a deeper pass, an axe scan against running pages catches contrast and ARIA-tree issues the linter can't. `@axe-core/playwright` is **not installed** — adding it is a new dependency, so get the user's approval first. Then add an `apps/web/e2e/a11y.spec.ts` that runs `AxeBuilder` against `/sign-in`, `/dashboard`, and a `/play/[subject]` session (reuses `e2e/global-setup.ts` auth), asserting zero serious/critical violations.

## Output

A findings table ranked by severity, then — only if the user says to fix —
apply the changes and verify: `cd apps/web && npx eslint . && npm run typecheck && npm run test`. Note that `jsx-a11y` now guards regressions in CI (`.github/workflows/ci.yml`).

## Mobile note (apps/mobile)

React Native uses a different API: `accessibilityLabel`, `accessibilityRole`, `accessibilityState`, and `accessible` on `Pressable`/`View` (not `aria-*`/`role`). `jsx-a11y` and axe do not apply. If the user wants a mobile a11y audit, check those props on every `Pressable` and interactive element instead.

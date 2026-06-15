---
version: alpha
name: KidsOnlineLearning
description: Dense, keyboard-first dark UI for an adaptive kids' learning game. Shared design system across web (Next.js + Tailwind v4) and mobile (Expo / React Native).
colors:
  # Brand — green progress/identity scale (web @theme: apps/web/app/globals.css)
  brand-50: "#f0fdf4"
  brand-100: "#dcfce7"
  brand-200: "#bbf7d0"
  brand-300: "#86efac"
  brand-400: "#4ade80"
  brand-500: "#22c55e"
  brand-600: "#16a34a"
  brand-700: "#15803d"
  brand-800: "#166534"
  brand-900: "#14532d"
  # Accent — amber, reserved for XP / level-up moments
  accent: "#f59e0b"
  accent-dark: "#b45309"
  # Neutrals — dark surface ramp (background → foreground)
  background: "#0f0f0f"
  surface: "#0a0a0a"
  surface-raised: "#171717"
  neutral-800: "#262626"
  neutral-700: "#404040"
  neutral-600: "#525252"
  neutral-500: "#737373"
  neutral-400: "#a3a3a3"
  foreground: "#f5f5f5"
  # Status
  error: "#f87171"
  # Subjects — per-subject identity (apps/web/lib/subject-config.tsx, apps/mobile/lib/subject-config.ts)
  subject-math: "{colors.brand-400}"
  subject-reading: "#38bdf8"
  subject-science: "#a78bfa"
  subject-writing: "#fb7185"
  subject-coding: "#fbbf24"
typography:
  # System font stack; size carries hierarchy. Scale below is proposed — not yet
  # codified as named tokens; values mirror the Tailwind text-* utilities in use.
  display:
    fontFamily: system-ui
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: system-ui
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.4
  headline-md:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
  body-md:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  label-sm:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
spacing:
  # Dense 4px base scale; tight by default. Largest container padding observed is 24px.
  base: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
rounded:
  # Observed radii: web rounded-sm/md/full; mobile borderRadius 2/6/8.
  sm: 2px
  md: 6px
  lg: 8px
  full: 9999px
components:
  button-primary:
    backgroundColor: "{colors.brand-500}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: 10px
  button-primary-hover:
    backgroundColor: "{colors.brand-400}"
  button-secondary:
    backgroundColor: "{colors.neutral-800}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: 10px
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "{colors.background}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: 10px
  card:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.lg}"
    padding: 16px
  option-radio:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
---

# KidsOnlineLearning — DESIGN.md

A self-contained source of truth for the KidsOnlineLearning visual system. The YAML tokens above are normative; the prose below explains how to apply them. Web tokens live in `apps/web/app/globals.css` (`@theme`); mobile reads the same palette from `apps/mobile/lib/theme.ts` (`color.*`), with the per-subject palette in `apps/mobile/lib/subject-config.ts`. Treat this document as the canonical reference for both.

## Overview

KidsOnlineLearning is an adaptive learning game that serves kids questions calibrated to their level across five subjects, with a parent dashboard for tracking progress. Two audiences: **students** in a fast, repeated answer-loop, and **parents** scanning progress data. The UI must feel **fast, dense, and keyboard-first** — information-rich and predictable, never a generic, spacious SaaS dashboard. It is **dark by default**: a near-black canvas with a single green that signals progress and a reserved amber for celebration.

## Colors

The palette is anchored by one expressive green (brand) on a dark neutral ramp, with amber held back for reward moments and a per-subject accent set for identity.

- **Brand green (`brand-400` #4ade80 → `brand-600` #16a34a):** The primary color — progress bars, primary buttons, focus rings, correct states. `brand-500` is the default action fill; `brand-400` the hover/active and on-dark text tint.
- **Accent amber (`accent` #f59e0b):** Reserved exclusively for XP and level-up celebration. Do not use it for ordinary actions — its scarcity is what makes a level-up feel earned.
- **Neutrals (`background` #0f0f0f → `foreground` #f5f5f5):** A dark surface ramp. `background` is the canvas, `surface`/`surface-raised` lift cards and inputs, `neutral-700/800` are borders and dividers, `neutral-400/500` carry secondary/metadata text.
- **Error (#f87171):** Reserved for validation errors and destructive actions only.
- **Subjects:** math = brand green, reading = sky #38bdf8, science = violet #a78bfa, writing = rose #fb7185, coding = amber #fbbf24. Used for per-subject identity (icons, level grids, chart lines) — not as general UI color. Note coding intentionally reuses the amber hue; keep it scoped to subject identity so it never reads as a level-up cue.

## Typography

A single **system font stack** (`system-ui, -apple-system, sans-serif`) on both platforms — no custom/web fonts. Hierarchy is communicated by **size and weight, never decoration**. The interface skews small and dense: most text is `body-sm` (14px) or `label-sm` (12px); reserve `headline-*` and `display` for screen titles and key numbers (XP, level). Weight steps are 400 (body) → 500 (labels) → 600 (headlines); avoid more than two weights in a single view.

## Layout

Dense and tight. The spacing scale is a **4px base** and most rhythm comes from `xs`–`lg` (4–16px); the largest container padding in the system is `xl` (24px) — there is no looser step on purpose. Group related elements with small gaps and let proximity, not whitespace, do the work.

The system is **keyboard-first**: every interactive element is reachable via `Tab` in a logical order and operable via `Enter`/`Space`, using real semantic elements (`button`, `input`, `a`) or correct `role`/`aria-*`. The parent dashboard is optimized for **tablet+ widths**; the game loop works down to phone widths.

## Elevation & Depth

**Flat — no drop shadows.** Hierarchy is conveyed by **tonal layering on the dark canvas**: `background` (#0f0f0f) recedes, `surface`/`surface-raised` step forward for cards and inputs, and `neutral-700/800` hairline borders separate regions. Going up a level means a lighter surface or a border, not a shadow.

## Shapes

Restrained, consistent corners. `rounded-md` (6px) is the default for buttons, inputs, and option cards; `rounded-lg` (8px) for larger containers/cards; `rounded-sm` (2px) for small chips/indicators; `rounded-full` only for pills, avatars, and circular progress. Don't mix sharp and round corners in the same view.

## Components

- **Buttons:** `button-primary` is `brand-500` filled, `brand-400` on hover, `~10px` padding, `rounded-md`. `button-secondary` uses `neutral-800` on dark. `button-danger` uses `error` for destructive actions only. Every button shows a visible `brand-400` focus ring (`focus-visible:ring-2`).
- **Inputs:** `surface`-filled, `foreground` text, `rounded-md`, with a `brand-400` focus ring and `error` border/text on validation failure.
- **Cards:** `surface-raised` fill, `rounded-lg`, `~16px` padding; hairline `neutral-800` border instead of shadow.
- **Question option / radio:** rendered as real radios (`role="radio"` + `aria-checked`) inside a labeled group; selected state uses a `brand-400` border/tint. Must be selectable and submittable by keyboard.
- **Progress bar:** track on `neutral-800`, fill in the subject color (brand green for math, subject hue otherwise).

## Do's and Don'ts

- **Do** use `brand.*`, `accent`, and `subject-*` tokens — **never** default Tailwind blue or ad-hoc hex.
- **Do** keep amber (`accent`) exclusively for XP / level-up celebration.
- **Do** keep layouts dense; let proximity and size create hierarchy.
- **Do** give every interactive element a visible `brand-400` focus ring and a logical tab order.
- **Do** maintain WCAG AA contrast (4.5:1 normal text) against the dark surfaces.
- **Don't** add drop shadows — use tonal surfaces and borders for depth.
- **Don't** use oversized spacing, centered hero layouts, or decorative UI patterns.
- **Don't** use more than two font weights in a single screen.
- **Don't** let subject-coding amber read as a reward cue — scope it to subject identity.

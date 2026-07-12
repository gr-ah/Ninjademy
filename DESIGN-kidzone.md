# Ninjademy — Kid Zone design addendum

This extends the existing `DESIGN.md`. That document is unchanged and now describes the **Parent / Pro Zone** — the dashboard parents and educators use: dark, dense, keyboard-first, system font, no shadows. This document adds the **Kid Zone**: the game loop a child plays in.

Both zones share one token core — brand green means *progress*, amber means *reward*, and the five subject hues carry subject identity. The Kid Zone changes **spatial scale, color application, type, and motion**. It does **not** change those underlying semantics.

> **Status update:** the strict two-zone split below was the original intent, but the Parent and Admin dashboard *chrome* (page canvas, cards, section nav, section labels, buttons, inputs, status pills) has since migrated onto the Kid Zone token set — see §12. `DESIGN.md`'s neutral Pro Zone tokens (`bg-surface`, `rounded-md`, `text-fg`) remain the live system for auth/onboarding, legal pages, and a handful of not-yet-migrated components, but are no longer the default for anything under `/parent` or `/admin`. When touching a parent/admin component, prefer the Kid Zone tokens in §12 over the Pro Zone ones in `DESIGN.md`, even though the density stays Pro-Zone-like (compact, table-heavy, small text) rather than the gameplay's spacious touch targets.

---

## 1. Two zones at a glance

| | Dashboard chrome (Parent & Admin) | Kid Zone gameplay |
|---|---|---|
| Audience | parents, educators, admins | children (~5–9 — see §11) |
| Density | dense, compact | spacious, large targets |
| Input | keyboard-first | touch-first |
| Canvas | deep indigo `#181634` (`--color-kid-bg`) | deep indigo `#181634` ("dojo at night") |
| Color use | Kid Zone surface/text/pill tokens, restrained (no subject-hue tile fills) | subject hues as full surfaces |
| Type | system font (Nunito not yet adopted outside gameplay) | rounded display (Nunito) |
| Motion | minimal | celebration on milestones |
| Spec | §12 below | this addendum, §2–§10 |

Routing: a child only ever sees the Kid Zone gameplay loop. A parent sees the Parent dashboard, an admin the Admin dashboard — both now painted with Kid Zone surface/pill/color tokens rather than `DESIGN.md`'s original neutral Pro Zone ramp, though interaction density stays Pro-Zone-like (tables, compact pills, no oversized touch targets).

---

## 2. Canvas & surfaces (Kid Zone)

The near-black canvas is warmed to a deep indigo. It reads as "night," which doubles as the ninja/dojo theme while staying easy on young eyes.

| Token | Value | Use |
|---|---|---|
| `kid-bg` | `#181634` | page canvas |
| `kid-surface` | `#242152` | cards, hero, question card |
| `kid-surface-raised` | `#2e2a60` | answer tiles, secondary buttons, chrome |
| `kid-surface-sunken` | `#1c1940` | inset panels (e.g. XP meter) |
| `kid-border` | `rgba(255,255,255,.08)` | default hairline |
| `kid-border-strong` | `rgba(255,255,255,.14)` | emphasis hairline / device frame |

Still flat. **No drop shadows anywhere** — depth comes from tonal layering plus hairline borders, exactly as the Pro Zone. Radii run larger and friendlier here: 12–16px on tiles and cards, 20–24px on the question card and celebration modal, `999px` for chips and pills.

---

## 3. Text on indigo

| Token | Value |
|---|---|
| `kid-text` | `#f6f4ff` |
| `kid-text-secondary` | `#b7b2dc` |
| `kid-text-tertiary` | `#8a85b4` |

All three meet WCAG AA on `kid-bg` and the surface tokens.

---

## 4. Subject color as surface

The five subject hues from `subject-config` are promoted from accents to **full tile fills**:

| Subject | Fill | Icon |
|---|---|---|
| Math | `#22c55e` | `ti-calculator` |
| Reading | `#38bdf8` | `ti-book` |
| Science | `#a78bfa` | `ti-flask` |
| Writing | `#fb7185` | `ti-pencil` |
| Coding | `#fbbf24` | `ti-code` |

**Contrast rule (critical):** text and icons placed *on* a colored tile use the darkest shade of that same hue family — never white, never black, never neutral gray. This keeps vivid tiles AA-readable.

| Subject | Title text | Icon / detail |
|---|---|---|
| Math | `#14532d` | `#15803d` |
| Reading | `#0c4a6e` | `#075985` |
| Science | `#4c1d95` | `#5b21b6` |
| Writing | `#881337` | `#9f1239` |
| Coding | `#78350f` | `#92400e` |

Icons sit in a `rgba(255,255,255,.92)` disc so the glyph reads cleanly at small sizes.

---

## 5. Belt system (progression)

Belts map martial-arts ranks onto learning levels, ten per subject (`lib/belts.ts`):

`white → yellow → orange → green → purple → blue → brown → red → black stripe → black`

| Belt | Color |
|---|---|
| White | `#e5e7eb` |
| Yellow | `#facc15` |
| Orange | `#fb923c` |
| Green | `#22c55e` |
| Purple | `#a78bfa` |
| Blue | `#3b82f6` |
| Brown | `#92400e` |
| Red | `#dc2626` |
| Black Stripe | `#1a1a1a` (diagonal stripe swatch on the belt path — see §10) |
| Black | `#000000` |

**Scope (this is what keeps the palette from collapsing):** belt color appears *only* on (a) Mochi's headband, (b) the belt-badge component, and (c) the belt path's own rank-strip nodes (§10) — belt color *is* the badge there, just repeated once per rank instead of once for the current rank. It never colors anything else: not a page background, a button, or a progress bar.

Three signals stay distinct and are never blended:

- **Belt color** = level identity (which rank the child holds).
- **Brand green ramp** (`#22c55e` / `#4ade80`) = progress *within* the current belt (progress bars, "3 / 5").
- **Reserved amber** = the belt-up / XP moment, and nothing else.

---

## 6. Reserved amber (reaffirmed)

Amber `#f59e0b`, bright `#fbbf24`, is reserved for **XP and level-up celebration** — nowhere else. The one allowed reuse is the **coding** subject's `#fbbf24`, scoped strictly to that tile's identity; it must never read as a reward cue. (Helped by context: the coding amber only appears as a subject tile, never near an XP counter or a celebration.)

---

## 7. Typography — *departure, pending sign-off*

The Kid Zone uses a **rounded display font (Nunito)** for warmth and legibility for early readers, replacing the Pro Zone's system font.

- 400 body, 700 emphasis, 800 headings & numbers.
- Fallback stack: `'Nunito', system-ui, -apple-system, sans-serif`.

This departs from the Pro Zone's "system font only" rule and is one of the four items awaiting your sign-off (§11).

---

## 8. Spacing & sizing — *departure, pending sign-off*

- Primary actions and answer tiles: **≥ 56px** tall.
- Looser padding than the Pro Zone's 24px ceiling — cards breathe at 16–24px, with 10–16px gaps.
- Larger type scale: questions 40–44px (web) / 30px (phone); headings 19–30px.

Rationale: for a young child, density *is* cognitive load. One obvious primary action per screen.

---

## 9. Motion & celebration — *departure, pending sign-off*

Scoped to the Kid Zone only.

- Instant, friendly feedback on every answer (correct state fills brand green with a check — never red-as-punishment for the child).
- Confetti + sparkle burst on belt-up, anchored by Mochi in the newly earned belt.
- No motion in the Pro Zone. Still no shadows anywhere.

---

## 10. Core components

- **Subject tile** — colored surface, white icon disc, title + mini progress bar + level, all in the hue's dark family.
- **Hero / Continue** — Mochi greeting plus a single primary green CTA; the one obvious action on the home screen.
- **Question loop** — minimal chrome; one big question; four large answer tiles (2×2); "Hear it" (read-aloud) and "Ask Mochi" (hint); brand-green correct state; green "Next".
- **Belt-up celebration** — confetti, Mochi in the new belt, amber "Belt up!" headline, belt badge, `+50 XP` on an amber meter, green "Keep training".
- **Belt path** — a glanceable rank strip: earned belts checked, "you" highlighted, next in full color, later ones locked and faded.
- **Status chips** — streak (`ti-flame`), XP (`ti-bolt`, amber), belt (color swatch + label). Chip pattern on dark: hue at ~16% opacity background, bright hue text.

Icons: Tabler **outline** set throughout. No emoji.

---

## 11. Open decisions (confirm before build)

1. **Target age** — designed for ~5–9 (early readers). Older (9–11) → tighten spacing, reduce roundness, less hand-holding.
2. **Brightness** — currently a dark "dojo at night." Could shift lighter / daytime if a brighter feel is preferred.
3. **Sign-off on the four departures** in §7–§9 (type, spacing, subject-as-surface, motion). These are currently baked into the mockups but are not yet approved against the Pro Zone rules.
4. **Primary device** — tablet/touch vs. desktop, which affects how far the touch-target sizing pushes.

---

## 12. Dashboard chrome (Parent & Admin)

Both dashboards share `(app)/layout.tsx`: `--color-kid-bg` canvas, starfield background, `text-kid-text` header with the "Ninjademy" wordmark, theme toggle, and sign-out — same shell whether the signed-in user is a parent or an admin. Everything below applies to both `/parent/*` and `/admin/*`.

**Card** — the one repeated container for every section (admin Users list, admin Settings, parent Overview's Progress/Controls/Accuracy/History, parent Add child, parent Settings' Account/Billing/Passcode/Notifications/Danger zone):

```
background: var(--color-kid-surface);
border: 1px solid var(--kid-border);
border-radius: 20px;
padding: 24px;
```

**Section label** (the card's own heading, e.g. "USERS (10)", "SUBSCRIPTION", "CHILDREN (2)", "Account", "Billing", "Danger zone"): `text-xs uppercase tracking-widest text-kid-text-tertiary`. A sub-item label *inside* a card (e.g. "Display name", "Account status") steps down to `text-sm font-medium text-kid-text` — only one heading per card gets the uppercase eyebrow treatment.

**Section nav** (admin's Users/Settings, parent's Overview/Add child/Settings): plain text tabs sharing a `kid-border-strong` bottom hairline. Active tab is `text-kid-text font-semibold` with a `border-b-2 border-brand-400` underline (`aria-current="page"`); inactive tabs are `text-kid-text-tertiary hover:text-kid-text` with a transparent underline. Implemented as a small client component per dashboard (`AdminNav`, `ParentNav`) using `usePathname` — a route can claim its tab even when it isn't an exact path match (e.g. a child's edit page still highlights Parent's "Overview").

**Inputs**: `bg-kid-surface-sunken`, no border, `rounded-full`, `text-kid-text` / `placeholder:text-kid-text-tertiary`, `focus-visible:ring-2 ring-brand-400`. Pill-shaped even for a plain email/password field — there is no boxy `rounded-md` input left in either dashboard.

**Buttons** (all `rounded-full`):
- Primary: `bg-brand-400 text-neutral-950 font-bold`, hover `bg-brand-300`.
- Secondary / ghost: `bg-kid-surface-sunken text-kid-text` (or `text-kid-text-tertiary` for a quieter action), hover toward `text-kid-text`.
- Destructive: tinted `bg-error/14 text-error hover:bg-error/20` for an inline toggle/action; solid `bg-error text-white` for the confirming button inside a delete dialog.

**Status/subscription pills** (tint pattern `bg-{token}/14 text-{token}`, dot the same hue at full saturation): brand green = active or trialing (has access), amber (`accent`/`accent-bright`) = `past_due` (at risk), `error` = `canceled` or paused, neutral `kid-surface-sunken`/`kid-text-tertiary` = free / never subscribed. Same four-color logic drives both the admin subscription badge and the paused/active account pill.

**Confirm dialogs**: native `<dialog>`, `rounded-2xl bg-kid-surface-raised text-kid-text`, `border: 1px solid var(--kid-border-strong)`, `backdrop:bg-black/60`. Cancel is the sunken ghost pill; the destructive confirm is the solid `bg-error text-white` pill.

**Admin family split-view** (`/admin` Users tab): a parent directory (search + list) on the left, full family detail on the right — see `apps/web/components/admin/admin-users-split-view.tsx`.
- List rows: bold name + email, no avatar; a small subscription-status dot on the right (parents only).
- Search matches name, email, username, subscription label *and* raw status code (`"ninjademy pro"`, `"past due"`, `"trialing"`), and active/paused state — so admins never need to know the exact label wording.
- Default sort: Ninjademy Pro subscribers first, then trialing → past_due → canceled → free (which includes admins and orphaned students), newest-first within each tier.
- Detail panel: header (name, email, joined date, role select + active/pause pill + delete), a Subscription card (badge, renewal/access-end date, Paddle customer ID), and a Children table (Student — with a belt-colored dot from their highest subject level — Progress, Role, Status, Actions).

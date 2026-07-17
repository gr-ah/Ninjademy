# Handoff: Ninjademy Sound Design

## Overview
Defines the sound system for Ninjademy's Kid Zone game loop (with a companion Pro Zone parent control), plus a working prototype demonstrating each sound trigger. Covers what plays, when, how loud, and how it's implemented on web and native.

## About the Design Files
The bundled file (`Sound Design Guide.dc.html`) is a **design reference built in HTML** — an interactive prototype showing intended behavior and copy, not production code to copy directly. It synthesizes all sounds live via the Web Audio API (oscillator tones) purely so the demo needs no audio assets to try — production should use short, produced audio clips as described below, played through the recommended library per platform. The task is to recreate this sound-triggering behavior in Ninjademy's actual codebase (Next.js web app, Expo/React Native mobile app) using their existing patterns.

## Fidelity
**High-fidelity for behavior and event timing; placeholder for actual audio content.** Every trigger point, its timing relative to other UI feedback (XP bar animation, confetti, modal), and the mute/volume control are final. The actual sound *files* are not included — the prototype substitutes synthesized tones as stand-ins for tone/character reference only (see Sound Event Map for the intended feel of each).

## Screens / Views

### Kid Zone — Question screen (left panel of prototype)
**Purpose:** Child answers a multiple-choice question; sound reinforces correct answers, streaks, and belt-ups.
**Layout:** Indigo canvas (`--kid-bg #181634`), 460px-equivalent column: header (subject icon + name, mute toggle + volume slider) → streak chip + XP bar row → question card (hero, `--kid-radius-hero` 20px) with 2×2 answer-tile grid → helper caption.
**Components:**
- Subject icon: 36px circle filled with subject hue (`--subject-math #4ade80`), inner 26px white-92%-opacity disc, Tabler `ti-calculator` in `--subject-math-text` (#14532d). Never emoji.
- Mute toggle: pill button, `--kid-surface-raised` bg, Tabler `ti-volume`/`ti-volume-3` icon + label ("Sound on"/"Muted").
- Volume slider: native range input, accent color `--brand-400`, 0–1 range, step 0.01.
- Answer tiles: `--kid-surface-raised` default, `--kid-numeral` type (800/28px Nunito). Correct tile on answer: `--kid-correct` fill (#16a34a), 2px `--kid-correct-ring` border (#4ade80), white text, brief flash animation.
- Belt-up modal: centered overlay, `rgba(15,13,35,.72)` scrim, `--kid-surface` card, `--kid-radius-modal` 24px, confetti layer behind it (24 pieces, 4 subject/accent colors, falling + rotating).

### Pro Zone — Sound control (right panel, "Controls" card)
**Purpose:** Parent can globally silence their child's Kid Zone sessions.
**Layout:** Dense card, `--surface-raised` bg, 1px `--neutral-800` border, 8px radius — standard Pro Zone card.
**Components:** Label "Game sounds" (14px/500) + helper text "Applies to this child's Kid Zone sessions" (12px, `--neutral-500`) on the left; a 40×22px toggle switch on the right (`--pz-action` green when on, `--neutral-700` when off, white 18px knob). Wired to the same mute state as the Kid Zone demo to show the settings are one source of truth.

### Guide panels (right column, for engineering reference only — not user-facing UI)
Sound event map, recommended stack, code snippet, mute/volume/asset guidance, haptics pairing. Content is documentation, styled as Pro Zone cards; not part of the shipped product surface.

## Interactions & Behavior

| Event | Trigger | Timing | Notes |
|---|---|---|---|
| Tap | Any button / answer tile press | Immediate | Short, low-key click; also fires on Next, Hear it, mute toggle, belt-up dismiss |
| Correct | Answer tile matches | Immediate on selection | 3-note ascending triangle-wave chime |
| XP tick | Any correct answer | +250ms after correct sound | Soft, low-gain blip; paired with XP bar fill animation |
| Streak milestone | Every 3rd correct answer in a row | +380ms after correct sound | Brighter 2-note pop, layered after XP tick — distinct from the base correct sound |
| Belt up | 3 correct in a row since last belt-up | +500ms after correct sound | Full fanfare (5 rising notes + harmony layer + sparkle accents), confetti burst, modal open |

No sound plays on an incorrect answer — a miss stays silent (per the Kid Zone tone: no punitive feedback).

**Mute/volume:** global toggle + 0–1 volume slider; both persist to `localStorage` (`ninjademy-sound-muted`, `ninjademy-sound-volume`) on web — use `AsyncStorage`/`SecureStore` on native. Default un-muted at ~0.7 volume for new installs.

**Haptics (native only):** pair each sound with `expo-haptics`: tap → `impactAsync(Light)`, correct → `notificationAsync(Success)`, streak milestone → `impactAsync(Medium)`, belt up → `impactAsync(Heavy)` once + a light double-tap on confetti settle. Gate behind the same mute toggle and the OS's haptics/reduce-motion setting. Web has no true haptics API (Vibration API only reaches installed Android PWAs) — treat as bonus on web.

## State Management
- `muted: boolean`, `volume: number (0–1)` — persisted, shared across Kid Zone and Pro Zone control.
- `streak: number` — consecutive correct answers; resets to 0 on any miss.
- `correctStreakSinceBelt: number` — drives belt-up trigger at 3; resets on belt-up.
- `xp: number (0–100)` — animates on correct answers.
- Belt-up and confetti are transient UI state (`showBeltUp`, `showConfetti`), auto-populated confetti piece list, dismissed by user action.

## Design Tokens
Colors: `--kid-bg #181634`, `--kid-surface #242152`, `--kid-surface-raised #2e2a60`, `--kid-correct #16a34a` / `--kid-correct-ring #4ade80`, `--accent-bright #f59e0b`/`#fbbf24` (XP only), `--subject-math #4ade80` / `--subject-math-text #14532d`, `--pz-action` (Pro Zone toggle-on), `--neutral-700`/`--neutral-800` (Pro Zone borders/off-states).
Typography: Nunito 800 (`--kid-numeral`, `--kid-celebrate`, `--kid-heading`), Nunito 700 (`--kid-label`, `--kid-body-strong`), system font 500/600 for Pro Zone labels.
Radii: `--kid-radius-tile` 14px, `--kid-radius-hero` 20px, `--kid-radius-modal` 24px, `--kid-radius-pill` full; Pro Zone cards 8px.
No shadows anywhere (per design system — elevation via surface layering only).

## Assets
Icons: Tabler Icons webfont (`@tabler/icons-webfont` via jsDelivr CDN), outline set — `ti-calculator`, `ti-flame`, `ti-volume`, `ti-volume-3`, `ti-arrow-right`, `ti-star`, `ti-lock`, `ti-settings`, `ti-x`.

Audio: `sfx/` contains 9 rendered `.wav` reference clips (synthesized tones standing in for produced audio — not final launch assets) for every event in the Sound Event Map: `session-start`, `dojo-select`, `locked-thud`, `unlock-chime`, `ui-tap`, `correct-chime`, `xp-tick`, `streak-pop`, `belt-up-fanfare`. The prototype's `<audio>` elements already point at these files; replace them in place with produced clips (ideally compressed to mp3/aac for smaller downloads) and no code changes are needed.

## Screenshots
- `screenshot.png` — Kid Zone question screen (dojo picker, streak/XP, question card) + Pro Zone guide panels.
- `screenshot-beltup.png` — a correct answer selected (green tile fill state) mid-flow toward a belt-up.

## Files
- `Sound Design Guide.dc.html` — interactive prototype + engineering guide (open directly in a browser).

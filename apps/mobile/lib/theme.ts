// Shared color palette for the mobile app. Mirrors the web @theme tokens in
// apps/web/app/globals.css and the canonical DESIGN.md at the repo root.
// Subject colors live in ./subject-config.ts (per-subject identity).

export const color = {
  // Dark surface ramp
  bg: "#0f0f0f", // background canvas
  surface: "#0a0a0a", // card / input fill; also text on brand fills
  surfaceRaised: "#171717", // elevated option tiles, answer buttons
  border: "#262626", // neutral-800 hairline borders
  borderStrong: "#404040", // neutral-700

  // Text
  text: "#f5f5f5", // foreground
  textSecondary: "#a3a3a3", // neutral-400
  textMuted: "#737373", // neutral-500
  textFaint: "#525252", // neutral-600

  // Brand + status
  brand: "#4ade80", // brand-400 (progress/identity)
  onBrand: "#0a0a0a", // text/icon on brand or subject fills
  error: "#f87171",
  levelUp: "#fbbf24", // amber level-up cue

  // Kid Zone — dark purple surfaces (landing / sign-in screen)
  kidBg: "#181634",
  kidSurface: "#242152",
  kidText: "#f6f4ff",
  kidTextSecondary: "#b7b2dc",
  kidBorder: "rgba(255,255,255,0.08)" as string,
} as const;

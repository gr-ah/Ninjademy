// Shared color palette for the mobile app. Mirrors the web theme tokens in
// apps/web/app/globals.css and the canonical DESIGN.md at the repo root.
// Subject colors live in ./subject-config.ts (per-subject identity, theme-independent).

import { useColorScheme } from "react-native";
import type { ThemePreference } from "@ninjademy/types";
import { useThemeStore } from "./theme-store";

export type Colors = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  brand: string;
  onBrand: string;
  error: string;
  levelUp: string;
  kidBg: string;
  kidSurface: string;
  kidText: string;
  kidTextSecondary: string;
  kidBorder: string;
};

export const darkColors: Colors = {
  bg: "#0f0f0f",
  surface: "#0a0a0a",
  surfaceRaised: "#171717",
  border: "#262626",
  borderStrong: "#404040",
  text: "#f5f5f5",
  textSecondary: "#a3a3a3",
  textMuted: "#737373",
  textFaint: "#525252",
  brand: "#4ade80",
  onBrand: "#0a0a0a",
  error: "#f87171",
  levelUp: "#fbbf24",
  kidBg: "#181634",
  kidSurface: "#242152",
  kidText: "#f6f4ff",
  kidTextSecondary: "#b7b2dc",
  kidBorder: "rgba(255,255,255,0.08)",
};

export const lightColors: Colors = {
  bg: "#ffffff",
  surface: "#f5f5f5",
  surfaceRaised: "#ffffff",
  border: "#e5e5e5",
  borderStrong: "#d4d4d4",
  text: "#171717",
  textSecondary: "#525252",
  textMuted: "#737373",
  textFaint: "#a3a3a3",
  brand: "#16a34a",
  onBrand: "#ffffff",
  error: "#dc2626",
  levelUp: "#b45309",
  kidBg: "#f3f2fb",
  kidSurface: "#ffffff",
  kidText: "#1e1b3a",
  kidTextSecondary: "#4b466e",
  kidBorder: "rgba(0,0,0,0.08)",
};

export type ResolvedScheme = "light" | "dark";

export function useTheme(): {
  colors: Colors;
  scheme: ResolvedScheme;
  preference: ThemePreference;
} {
  const preference = useThemeStore((s) => s.preference);
  const system = useColorScheme();
  const scheme: ResolvedScheme =
    preference === "system" ? (system === "light" ? "light" : "dark") : preference;
  return { colors: scheme === "dark" ? darkColors : lightColors, scheme, preference };
}

// Backwards-compatible static export — dark palette. Prefer useTheme() in components.
export const color = darkColors;

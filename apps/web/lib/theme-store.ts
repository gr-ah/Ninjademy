"use client";

import { create } from "zustand";
import type { ThemePreference } from "@ninjademy/types";
import { updateTheme } from "@/app/(app)/actions";

type Resolved = "light" | "dark";

function systemTheme(): Resolved {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyClass(pref: ThemePreference): Resolved {
  const resolved = pref === "system" ? systemTheme() : pref;
  const el = document.documentElement;
  el.classList.toggle("dark", resolved === "dark");
  el.classList.toggle("light", resolved === "light");
  return resolved;
}

interface ThemeState {
  preference: ThemePreference;
  resolved: Resolved;
  // Sync the store with the server-known preference (called once on mount).
  init: (p: ThemePreference) => void;
  // User-initiated change: repaint + persist cookie + sync to the account.
  setPreference: (p: ThemePreference) => void;
  // Re-resolve while following the OS (matchMedia change while preference === 'system').
  syncSystem: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: "system",
  resolved: "dark",
  init: (p) => set({ preference: p, resolved: applyClass(p) }),
  setPreference: (p) => {
    set({ preference: p, resolved: applyClass(p) });
    void updateTheme(p);
  },
  syncSystem: () => {
    if (get().preference === "system") set({ resolved: applyClass("system") });
  },
}));

"use client";

import { create } from "zustand";
import type { ThemePreference } from "@ninjademy/types";
import { updateTheme } from "@/app/(app)/actions";

function applyClass(pref: ThemePreference): void {
  const el = document.documentElement;
  el.classList.toggle("dark", pref === "dark");
  el.classList.toggle("light", pref === "light");
}

interface ThemeState {
  preference: ThemePreference;
  // Sync the store with the server-known preference (called once on mount).
  init: (p: ThemePreference) => void;
  // User-initiated change: repaint + persist cookie + sync to the account.
  setPreference: (p: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: "dark",
  init: (p) => {
    applyClass(p);
    set({ preference: p });
  },
  setPreference: (p) => {
    applyClass(p);
    set({ preference: p });
    void updateTheme(p);
  },
}));

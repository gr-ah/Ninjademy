"use client";

import { useEffect } from "react";
import type { ThemePreference } from "@ninjademy/types";
import { useThemeStore } from "@/lib/theme-store";

// Seeds the theme store with the server-known preference and keeps the
// resolved theme in sync with the OS while the user is following "system".
export function ThemeInit({ initialPreference }: { initialPreference: ThemePreference }) {
  const init = useThemeStore((s) => s.init);
  const syncSystem = useThemeStore((s) => s.syncSystem);

  useEffect(() => {
    init(initialPreference);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", syncSystem);
    return () => mq.removeEventListener("change", syncSystem);
  }, [initialPreference, init, syncSystem]);

  return null;
}

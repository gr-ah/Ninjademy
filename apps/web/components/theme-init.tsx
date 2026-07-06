"use client";

import { useEffect } from "react";
import type { ThemePreference } from "@ninjademy/types";
import { useThemeStore } from "@/lib/theme-store";

// Seeds the theme store with the server-known preference on mount.
export function ThemeInit({ initialPreference }: { initialPreference: ThemePreference }) {
  const init = useThemeStore((s) => s.init);

  useEffect(() => {
    init(initialPreference);
  }, [initialPreference, init]);

  return null;
}

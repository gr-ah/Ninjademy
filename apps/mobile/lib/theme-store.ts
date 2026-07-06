import { create } from "zustand";
import type { ThemePreference } from "@ninjademy/types";
import { getJSON, setJSON } from "./storage";
import { supabase } from "./supabase";

const KEY = "theme";

interface ThemeState {
  preference: ThemePreference;
  // User-initiated change: persist locally + sync to the account.
  setPreference: (p: ThemePreference) => void;
  // Adopt the value stored on the account row (called once auth resolves).
  hydrateFromServer: (p: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  // MMKV is synchronous, so the first paint already has the right theme.
  // Anything other than an explicit "light" (a stale "system" value cached
  // locally from before this option was removed, or nothing cached yet)
  // falls back to dark.
  preference: getJSON<ThemePreference>(KEY) === "light" ? "light" : "dark",

  setPreference: (p) => {
    set({ preference: p });
    setJSON(KEY, p);
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        supabase.from("users").update({ theme: p }).eq("id", data.user.id).then(
          () => {},
          () => {},
        );
      }
    });
  },

  hydrateFromServer: (p) => {
    set({ preference: p });
    setJSON(KEY, p);
  },
}));

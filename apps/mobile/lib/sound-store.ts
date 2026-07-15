import { create } from "zustand";
import { getJSON, setJSON } from "./storage";

const MUTED_KEY = "ninjademy-sound-muted";
const VOLUME_KEY = "ninjademy-sound-volume";
const DEFAULT_VOLUME = 0.7;

interface SoundState {
  muted: boolean;
  volume: number;
  toggleMute: () => void;
  setVolume: (v: number) => void;
}

// Local-only preference (MMKV, same as theme) — not synced to the account,
// so it applies per-device rather than following the child across devices.
export const useSoundStore = create<SoundState>((set, get) => ({
  muted: getJSON<boolean>(MUTED_KEY) ?? false,
  volume: getJSON<number>(VOLUME_KEY) ?? DEFAULT_VOLUME,

  toggleMute: () => {
    const muted = !get().muted;
    set({ muted });
    setJSON(MUTED_KEY, muted);
  },

  setVolume: (v) => {
    const volume = Math.min(1, Math.max(0, v));
    set({ volume });
    setJSON(VOLUME_KEY, volume);
  },
}));

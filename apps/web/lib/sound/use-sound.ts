"use client";

import { useSyncExternalStore } from "react";
import { soundManager, DEFAULT_VOLUME, type SoundName } from "./sound-manager";

export function useSound() {
  const muted = useSyncExternalStore(soundManager.subscribe, soundManager.getMuted, () => false);
  const volume = useSyncExternalStore(soundManager.subscribe, soundManager.getVolume, () => DEFAULT_VOLUME);

  return {
    muted,
    volume,
    play: (name: SoundName) => soundManager.play(name),
    toggleMute: soundManager.toggleMute,
    setVolume: soundManager.setVolume,
  };
}

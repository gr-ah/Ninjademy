import { useSoundStore } from "../sound-store";
import { playSound, type SoundName } from "./sound-manager";

export function useSound() {
  const muted = useSoundStore((s) => s.muted);
  const volume = useSoundStore((s) => s.volume);
  const toggleMute = useSoundStore((s) => s.toggleMute);
  const setVolume = useSoundStore((s) => s.setVolume);

  return {
    muted,
    volume,
    toggleMute,
    setVolume,
    play: (name: SoundName) => playSound(name),
  };
}

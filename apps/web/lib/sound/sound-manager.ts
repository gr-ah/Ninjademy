import { Howl } from "howler";

export type SoundName =
  | "tap"
  | "correct"
  | "xpTick"
  | "streakPop"
  | "beltUp"
  | "dojoSelect"
  | "locked"
  | "unlock"
  | "sessionStart";

const SOUND_FILES: Record<SoundName, string> = {
  tap: "/sfx/ui-tap.wav",
  correct: "/sfx/correct-chime.wav",
  xpTick: "/sfx/xp-tick.wav",
  streakPop: "/sfx/streak-pop.wav",
  beltUp: "/sfx/belt-up-fanfare.wav",
  dojoSelect: "/sfx/dojo-select.wav",
  locked: "/sfx/locked-thud.wav",
  unlock: "/sfx/unlock-chime.wav",
  sessionStart: "/sfx/session-start.wav",
};

const MUTED_KEY = "ninjademy-sound-muted";
const VOLUME_KEY = "ninjademy-sound-volume";
export const DEFAULT_VOLUME = 0.7;

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

function readVolume(): number {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "");
    return Number.isNaN(v) ? DEFAULT_VOLUME : v;
  } catch {
    return DEFAULT_VOLUME;
  }
}

// Singleton — Howl instances are lazily created per sound and reused so
// repeated plays (e.g. rapid answer taps) don't re-fetch/re-decode audio.
class SoundManager {
  private howls = new Map<SoundName, Howl>();
  private listeners = new Set<() => void>();
  private muted = typeof window === "undefined" ? false : readMuted();
  private volume = typeof window === "undefined" ? DEFAULT_VOLUME : readVolume();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit() {
    this.listeners.forEach((l) => l());
  }

  getMuted = () => this.muted;
  getVolume = () => this.volume;

  private getHowl(name: SoundName): Howl {
    let howl = this.howls.get(name);
    if (!howl) {
      howl = new Howl({ src: [SOUND_FILES[name]] });
      this.howls.set(name, howl);
    }
    return howl;
  }

  play(name: SoundName) {
    if (this.muted || typeof window === "undefined") return;
    const howl = this.getHowl(name);
    howl.volume(this.volume);
    howl.play();
  }

  toggleMute = () => {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTED_KEY, this.muted ? "1" : "0");
    } catch {
      // best-effort persistence
    }
    this.emit();
  };

  setVolume = (v: number) => {
    this.volume = Math.min(1, Math.max(0, v));
    try {
      localStorage.setItem(VOLUME_KEY, String(this.volume));
    } catch {
      // best-effort persistence
    }
    this.emit();
  };
}

export const soundManager = new SoundManager();

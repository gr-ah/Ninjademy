import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { useSoundStore } from "../sound-store";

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

// Metro requires static, literal require() calls — can't build this map
// from a template string.
const SOURCES: Record<SoundName, number> = {
  tap: require("../../assets/sfx/ui-tap.wav"),
  correct: require("../../assets/sfx/correct-chime.wav"),
  xpTick: require("../../assets/sfx/xp-tick.wav"),
  streakPop: require("../../assets/sfx/streak-pop.wav"),
  beltUp: require("../../assets/sfx/belt-up-fanfare.wav"),
  dojoSelect: require("../../assets/sfx/dojo-select.wav"),
  locked: require("../../assets/sfx/locked-thud.wav"),
  unlock: require("../../assets/sfx/unlock-chime.wav"),
  sessionStart: require("../../assets/sfx/session-start.wav"),
};

// Preload once and keep instances alive, replaying from the start on each
// play() call rather than re-loading per tap.
const players = new Map<SoundName, AudioPlayer>();

function getPlayer(name: SoundName): AudioPlayer {
  let player = players.get(name);
  if (!player) {
    player = createAudioPlayer(SOURCES[name]);
    players.set(name, player);
  }
  return player;
}

export function playSound(name: SoundName) {
  const { muted, volume } = useSoundStore.getState();
  if (muted) return;
  const player = getPlayer(name);
  player.volume = volume;
  player.seekTo(0).then(() => player.play()).catch(() => {
    // Rapid double-taps can seek while the asset is still loading — skip.
  });
}

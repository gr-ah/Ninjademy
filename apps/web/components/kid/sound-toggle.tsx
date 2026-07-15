"use client";

import { useSound } from "@/lib/sound/use-sound";

export function SoundToggle() {
  const { muted, toggleMute, play } = useSound();

  return (
    <button
      type="button"
      aria-pressed={!muted}
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      title={muted ? "Sound off" : "Sound on"}
      onClick={() => {
        // Fires before the flip so toggling on plays a confirmation tap.
        if (muted) play("tap");
        toggleMute();
      }}
      className="inline-flex items-center justify-center rounded-full border p-1.5 text-kid-text-tertiary transition-colors hover:text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      style={{ borderColor: "var(--kid-border-strong)", background: "var(--kid-surface)", width: 32, height: 32 }}
    >
      <span aria-hidden="true">{muted ? "🔇" : "🔊"}</span>
    </button>
  );
}

"use client";

import { useSound } from "@/lib/sound/use-sound";

export function SoundSettingsToggle() {
  const { muted, toggleMute } = useSound();
  const on = !muted;

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-kid-text">Game sounds</p>
        <p className="text-xs text-kid-text-tertiary">Applies to this child&apos;s Kid Zone sessions.</p>
      </div>
      <button
        onClick={toggleMute}
        aria-pressed={on}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
          on
            ? "bg-brand-400/14 text-brand-400 hover:bg-brand-400/20"
            : "bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text"
        }`}
      >
        {on ? "On" : "Off"}
      </button>
    </div>
  );
}

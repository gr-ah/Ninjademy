"use client";

import { useEffect, useRef, useState } from "react";
import { useSound } from "@/lib/sound/use-sound";

function speakerIcon(muted: boolean, volume: number) {
  if (muted || volume === 0) return "🔇";
  if (volume < 0.34) return "🔈";
  if (volume < 0.67) return "🔉";
  return "🔊";
}

export function SoundToggle() {
  const { muted, volume, play, toggleMute, setVolume } = useSound();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Sound settings"
        title="Sound settings"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center justify-center rounded-full border p-1.5 text-kid-text-tertiary transition-colors hover:text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        style={{ borderColor: "var(--kid-border-strong)", background: "var(--kid-surface)", width: 32, height: 32 }}
      >
        <span aria-hidden="true">{speakerIcon(muted, volume)}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Volume"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            zIndex: 20,
            display: "flex",
            flexDirection: "column",
            gap: 10,
            padding: "12px 14px",
            minWidth: 180,
            background: "var(--kid-surface)",
            border: "1px solid var(--kid-border-strong)",
            borderRadius: "var(--kid-radius-tile)",
            boxShadow: "0 8px 24px rgba(0,0,0,.24)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--color-kid-text, #f6f4ff)" }}>Volume</span>
            <span style={{ fontSize: 12, color: "var(--color-kid-text-tertiary, #8a85b4)" }}>
              {muted ? "Muted" : `${Math.round(volume * 100)}%`}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            aria-label="Volume"
            disabled={muted}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            onPointerUp={() => !muted && play("tap")}
            style={{ width: "100%", accentColor: "var(--color-brand-400, #4ade80)", opacity: muted ? 0.4 : 1 }}
          />

          <button
            type="button"
            aria-pressed={!muted}
            onClick={() => {
              if (muted) play("tap");
              toggleMute();
            }}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={{
              alignSelf: "flex-start",
              fontSize: 12,
              fontWeight: 700,
              padding: "4px 10px",
              borderRadius: "var(--kid-radius-pill)",
              border: "none",
              cursor: "pointer",
              background: muted ? "var(--color-brand-400, #4ade80)" : "var(--color-kid-surface-sunken)",
              color: muted ? "#08321a" : "var(--color-kid-text-tertiary, #8a85b4)",
            }}
          >
            {muted ? "Unmute" : "Mute"}
          </button>
        </div>
      )}
    </div>
  );
}

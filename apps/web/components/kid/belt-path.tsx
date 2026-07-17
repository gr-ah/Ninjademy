"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { BELTS, getBeltIndexForLevel, getBeltDifficulty, readableTextOn } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { soundManager } from "@/lib/sound/sound-manager";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

type BeltStatus = "earned" | "current" | "locked";

function statusFor(index: number, currentIndex: number): BeltStatus {
  return index < currentIndex ? "earned" : index === currentIndex ? "current" : "locked";
}

// Zig-zag stagger: even indices (0-based) lift up, matching the same
// alternating-offset pattern used by the in-game Level Path.
function staggerFor(index: number): string | undefined {
  return index % 2 === 0 ? "translateY(-8px)" : undefined;
}

// Belt color fills the banner's accent border AND the path nodes below —
// per DESIGN-kidzone.md §5's belt-badge exception (see §10: "belt path...
// next belt in full color"). It must never bleed into the page background
// or the CTA.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const currentIndex = getBeltIndexForLevel(currentLevel);
  const belt = BELTS[currentIndex]!;
  const [selected, setSelected] = useState(currentIndex);

  const selectedBelt = BELTS[selected]!;
  const selectedStatus = statusFor(selected, currentIndex);
  // Black Belt (last index) spans two curriculum tiers by within-belt level —
  // use the real currentLevel when previewing the current belt so the split
  // resolves correctly; any other belt only ever needs its first level.
  const selectedLevel = selected === currentIndex ? currentLevel : selected * 10 + 1;
  const selectedTier = getCurriculumTier(subject, getBeltDifficulty(selectedLevel));

  return (
    <div>
      <div
        style={{
          borderLeft: `4px solid ${belt.hex}`,
          background: "var(--color-kid-surface)",
          borderRadius: "0 12px 12px 0",
          padding: "12px 16px",
          marginBottom: 20,
        }}
      >
        <p style={{ fontWeight: 800, fontSize: 15, color: "var(--color-kid-text)", margin: 0 }}>
          {belt.name}
        </p>
        <p style={{ fontSize: 11.5, color: "var(--color-kid-text-secondary)", margin: "2px 0 0" }}>
          {belt.description}
        </p>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, overflowX: "auto", padding: "22px 6px 10px" }}>
        {BELTS.map((b, index) => {
          const status = statusFor(index, currentIndex);
          const iconColor = readableTextOn(b.hex);
          return (
            <button
              key={b.name}
              type="button"
              onClick={() => {
                soundManager.play(status === "locked" ? "locked" : "tap");
                setSelected(index);
              }}
              aria-label={`${b.name}${status === "locked" ? ", locked" : status === "current" ? ", current" : ", earned"}`}
              aria-pressed={selected === index}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{
                // Grows to fill the row (so nodes span its full width instead
                // of clumping left with empty space on the right) up to a
                // comfortable cap, and shrinks no smaller than a tappable
                // minimum on narrow screens — overflowX above is the fallback
                // if even the minimum doesn't fit.
                flex: "1 1 0",
                minWidth: 30,
                maxWidth: 40,
                aspectRatio: "1",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: b.swatch ?? b.hex,
                opacity: status === "locked" ? 0.4 : 1,
                border: selected === index ? "2px solid var(--color-accent-bright)" : "2px solid transparent",
                boxShadow: status === "current" ? "0 0 0 3px var(--color-accent-bright)" : "none",
                cursor: "pointer",
                transform: staggerFor(index),
                transition: "transform .12s ease",
              }}
            >
              {status === "earned" && (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={iconColor}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
              {status === "locked" && (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={iconColor}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              )}
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 14,
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border-strong)",
          borderRadius: "var(--kid-radius-tile)",
          padding: "14px 16px",
        }}
      >
        <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", margin: "0 0 4px" }}>
          {subject === "coding" ? selectedBelt.name : `${selectedBelt.name} · Grade ${selectedTier.grade}`}
        </p>
        <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)", margin: "0 0 8px" }}>
          {selectedTier.topics}
        </p>
        <p style={{ fontSize: 11, color: "var(--color-kid-text-tertiary)", margin: 0 }}>
          {selectedStatus === "locked"
            ? `🔒 Locked — finish ${belt.name} to unlock`
            : selectedStatus === "current"
              ? "You are here"
              : "Completed"}
        </p>
      </div>
    </div>
  );
}

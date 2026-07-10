"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { BELTS, getBeltIndexForLevel, getBeltDifficulty, readableTextOn } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

// Belt color is scoped to these node circles only, per DESIGN-kidzone.md §5 —
// it must never bleed into the surrounding screen's background or CTA.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const currentIndex = getBeltIndexForLevel(currentLevel);
  const [expanded, setExpanded] = useState<number | null>(currentIndex);

  return (
    <div>
      <div
        style={{
          display: "flex",
          gap: 10,
          overflowX: "auto",
          padding: "4px 2px 10px",
        }}
      >
        {BELTS.map((belt, index) => {
          const status = index < currentIndex ? "earned" : index === currentIndex ? "current" : "locked";
          const iconColor = readableTextOn(belt.hex);
          return (
            <button
              key={belt.name}
              type="button"
              onClick={() => setExpanded(expanded === index ? null : index)}
              aria-label={`${belt.name}${status === "earned" ? ", earned" : status === "current" ? ", your current belt" : ", locked"}`}
              aria-expanded={expanded === index}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{
                flexShrink: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: 0,
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  background: belt.hex,
                  opacity: status === "locked" ? 0.35 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: status === "current" ? "0 0 0 3px var(--color-accent-bright)" : "none",
                }}
              >
                {status === "earned" && (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
                {status === "locked" && (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="5" y="11" width="14" height="9" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                )}
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: status === "current" ? "var(--color-accent-bright)" : "var(--color-kid-text-tertiary)",
                  whiteSpace: "nowrap",
                }}
              >
                {status === "current" ? "You" : belt.name.replace(" Belt", "")}
              </span>
            </button>
          );
        })}
      </div>

      {expanded !== null && (
        <BeltInfo subject={subject} beltIndex={expanded} level={expanded === currentIndex ? currentLevel : expanded * 10 + 1} />
      )}
    </div>
  );
}

function BeltInfo({ subject, beltIndex, level }: { subject: Subject; beltIndex: number; level: number }) {
  const belt = BELTS[beltIndex]!;
  const tier = getBeltDifficulty(level);
  const curriculum = getCurriculumTier(subject, tier);

  return (
    <div
      style={{
        background: "var(--color-kid-surface)",
        border: "1px solid var(--kid-border)",
        borderRadius: "var(--kid-radius-tile)",
        padding: "14px 16px",
      }}
    >
      <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", margin: "0 0 2px" }}>
        {belt.name} · Grade {curriculum.grade}
      </p>
      <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)", margin: "0 0 6px" }}>
        {curriculum.topics}
      </p>
      <p style={{ fontSize: 11, color: "var(--color-kid-text-tertiary)", margin: 0 }}>
        {belt.description}
      </p>
    </div>
  );
}

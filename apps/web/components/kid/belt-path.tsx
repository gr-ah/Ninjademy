"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { getBeltForLevel, getBeltDifficulty } from "@/lib/belts";
import { CURRICULUM } from "@/lib/curriculum";

interface BeltPathProps {
  subject: Subject;
  currentLevel: number;
}

type TierStatus = "completed" | "current" | "locked";

function statusFor(tier: number, currentTier: number): TierStatus {
  return tier < currentTier ? "completed" : tier === currentTier ? "current" : "locked";
}

// Belt color is scoped to the banner's accent border only, per DESIGN-kidzone.md §5 —
// it must never bleed into node fills, the background, or the CTA.
export function BeltPath({ subject, currentLevel }: BeltPathProps) {
  const belt = getBeltForLevel(currentLevel);
  const currentTier = getBeltDifficulty(currentLevel);
  const tiers = CURRICULUM[subject];
  const [selected, setSelected] = useState(currentTier);

  const selectedTier = tiers[selected - 1]!;
  const selectedStatus = statusFor(selected, currentTier);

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

      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, overflowX: "auto", padding: "20px 2px 8px" }}>
        {tiers.map((tier) => {
          const status = statusFor(tier.tier, currentTier);
          return (
            <button
              key={tier.tier}
              type="button"
              onClick={() => setSelected(tier.tier)}
              aria-label={`Tier ${tier.tier}, Grade ${tier.grade}${
                status === "locked" ? ", locked" : status === "current" ? ", current" : ", completed"
              }`}
              aria-pressed={selected === tier.tier}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{
                flexShrink: 0,
                width: 32,
                height: 32,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 800,
                background:
                  status === "completed"
                    ? "rgba(74,222,128,.16)"
                    : status === "current"
                      ? "var(--color-accent-bright)"
                      : "var(--color-kid-surface-raised)",
                color:
                  status === "completed"
                    ? "var(--color-brand-400)"
                    : status === "current"
                      ? "#3a2604"
                      : "var(--color-kid-text-tertiary)",
                opacity: status === "locked" ? 0.4 : 1,
                border: selected === tier.tier ? "2px solid var(--color-accent-bright)" : "2px solid transparent",
                cursor: "pointer",
                transform: tier.tier % 2 === 1 ? "translateY(-8px)" : undefined,
                transition: "transform .12s ease",
              }}
            >
              {tier.tier}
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
          Grade {selectedTier.grade}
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

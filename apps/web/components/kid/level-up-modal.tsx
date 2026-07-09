"use client";

import { useEffect, useRef } from "react";
import type { Subject } from "@ninjademy/types";
import { getNinjaRank, getBeltForLevel, getLevelWithinBelt, LEVELS_PER_BELT } from "@/lib/belts";

interface LevelUpModalProps {
  subject: Subject;
  newLevel: number;
  xpEarned: number;
  onContinue: () => void;
}

export function LevelUpModal({ subject, newLevel, xpEarned, onContinue }: LevelUpModalProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const rank = getNinjaRank(subject, newLevel);
  const belt = getBeltForLevel(newLevel);
  const levelWithin = getLevelWithinBelt(newLevel);

  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(24,22,52,.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        zIndex: 50,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="levelup-modal-title"
        style={{
          background: "var(--color-kid-surface, #242152)",
          border: "1px solid var(--kid-border-strong, rgba(255,255,255,.14))",
          borderRadius: "var(--kid-radius-modal)",
          padding: "40px 32px",
          textAlign: "center",
          maxWidth: 380,
          width: "100%",
          animation: "kidPop .4s cubic-bezier(.34,.61,.48,.97) forwards",
        }}
      >
        {/* Amber circle — level-up is an XP/reward moment per design spec */}
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(245,158,11,.15)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </div>

        <p
          id="levelup-modal-title"
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 28,
            lineHeight: 1.15,
            color: "var(--color-accent-bright)",
            marginBottom: 4,
          }}
        >
          Level up!
        </p>

        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontSize: 13,
            color: "var(--color-kid-text-secondary, #b7b2dc)",
            marginBottom: 20,
          }}
        >
          {belt.name} · Level {levelWithin}/{LEVELS_PER_BELT}
        </p>

        {/* Rank card — brand coral chip pattern per design spec */}
        <div
          style={{
            background: "rgba(241,173,116,.08)",
            border: "1px solid rgba(241,173,116,.2)",
            borderRadius: "var(--kid-radius-tile)",
            padding: "14px 20px",
            marginBottom: 20,
          }}
        >
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontWeight: 800,
              fontSize: 22,
              color: "var(--color-brand-400)",
              margin: "0 0 4px",
            }}
          >
            {rank}
          </p>
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontSize: 12,
              color: "var(--color-kid-text-secondary, #b7b2dc)",
              margin: 0,
              textTransform: "capitalize",
            }}
          >
            {subject} · {belt.name}
          </p>
        </div>

        {/* Amber XP — reserved amber per design spec */}
        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 32,
            lineHeight: 1,
            color: "var(--color-accent-bright)",
            marginBottom: 28,
          }}
        >
          +{xpEarned} XP
        </p>

        <button
          ref={btnRef}
          onClick={onContinue}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-kid)",
            fontSize: 16,
            fontWeight: 700,
            padding: "14px 36px",
            minHeight: 56,
            borderRadius: "var(--kid-radius-pill)",
            background: "var(--color-kid-action)",
            color: "#fff",
            border: "none",
            cursor: "pointer",
            width: "100%",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action-hover)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action)";
          }}
        >
          Keep training
        </button>
      </div>
    </div>
  );
}

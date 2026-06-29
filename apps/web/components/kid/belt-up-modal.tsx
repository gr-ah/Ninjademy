"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import type { Subject } from "@ninjademy/types";
import { getNinjaRank } from "@/lib/belts";

const BELT_COLORS: Record<string, string> = {
  "Yellow Belt":       "var(--color-belt-yellow)",
  "Orange Belt":       "var(--color-belt-orange)",
  "Green Belt":        "var(--color-belt-green)",
  "Blue Belt":         "var(--color-belt-blue)",
  "Purple Belt":       "var(--color-belt-purple)",
  "Brown Belt":        "var(--color-belt-brown)",
  "Red Belt":          "var(--color-belt-red)",
  "Black Stripe Belt": "var(--color-belt-black-stripe)",
  "Black Belt 1st Dan": "var(--color-belt-black)",
};

const BELT_MOCHI: Record<string, string> = {
  "Yellow Belt": "/brand/mochi-yellow-belt.svg",
  "Orange Belt": "/brand/mochi-orange-belt.svg",
};

interface BeltUpModalProps {
  beltName: string;
  subject: Subject;
  newLevel: number;
  xpEarned: number;
  onContinue: () => void;
}

export function BeltUpModal({ beltName, subject, newLevel, xpEarned, onContinue }: BeltUpModalProps) {
  const mochiSrc = BELT_MOCHI[beltName] ?? "/brand/mochi-logo.svg";
  const beltColor = BELT_COLORS[beltName] ?? "#e5e7eb";
  const btnRef = useRef<HTMLButtonElement>(null);
  // First rank in the new belt — shown as a teaser of what the child is now working toward
  const firstRankInBelt = getNinjaRank(subject, newLevel);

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
        aria-labelledby="belt-modal-title"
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
        <Image
          src={mochiSrc}
          alt="Mochi"
          width={88}
          height={88}
          style={{ margin: "0 auto 16px" }}
        />

        <p
          id="belt-modal-title"
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 30,
            lineHeight: 1.15,
            color: "var(--color-accent-bright)",
            marginBottom: 8,
          }}
        >
          Belt up!
        </p>
        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontSize: 14,
            color: "var(--color-kid-text-secondary, #b7b2dc)",
            marginBottom: 24,
          }}
        >
          You earned your {beltName.toLowerCase()}!
        </p>

        <div
          style={{
            width: 56,
            height: 36,
            background: beltColor,
            borderRadius: 3,
            margin: "0 auto 20px",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%,-50%)",
              width: 14,
              height: 9,
              background: "rgba(0,0,0,.25)",
              borderRadius: "50%",
            }}
          />
        </div>

        {/* Brand green rank card — shows the first rank to earn in the new belt */}
        <div
          style={{
            background: "rgba(74,222,128,.08)",
            border: "1px solid rgba(74,222,128,.2)",
            borderRadius: "var(--kid-radius-tile)",
            padding: "10px 16px",
            marginBottom: 20,
          }}
        >
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontWeight: 800,
              fontSize: 16,
              color: "var(--color-brand-400)",
              margin: "0 0 2px",
            }}
          >
            {firstRankInBelt}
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
            {`First rank in ${beltName.toLowerCase()}`}
          </p>
        </div>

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
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action-hover)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action)"; }}
        >
          Keep training
        </button>
      </div>
    </div>
  );
}

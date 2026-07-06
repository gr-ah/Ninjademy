"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { SubjectTile } from "./subject-tile";
import { SubjectResetModal } from "./subject-reset-modal";

interface SubjectProgressCardProps {
  subject: Subject;
  beltName: string;
  levelWithinBelt: number;
  levelsPerBelt: number;
  progressPct: number;
  currentLevel: number;
}

export function SubjectProgressCard({ currentLevel, ...tileProps }: SubjectProgressCardProps) {
  const [resetOpen, setResetOpen] = useState(false);
  const { subject } = tileProps;

  return (
    <div style={{ position: "relative" }}>
      <SubjectTile {...tileProps} />
      <button
        type="button"
        aria-label={`Reset ${subject} progress`}
        onClick={() => setResetOpen(true)}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          width: 24,
          height: 24,
          borderRadius: "50%",
          border: "none",
          background: "rgba(0,0,0,.2)",
          color: "rgba(255,255,255,.9)",
          fontSize: 13,
          lineHeight: 1,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        ⟲
      </button>
      {resetOpen && (
        <SubjectResetModal subject={subject} currentLevel={currentLevel} onClose={() => setResetOpen(false)} />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Subject } from "@ninjademy/types";
import { BELTS, readableTextOn, levelForBeltIndex, getBeltDifficulty } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { gradeLabel } from "@/lib/curriculum-grade-groups";
import { SUBJECTS, SUBJECT_CONFIG } from "@/lib/subject-config";

type CaptionMode = "belts" | "grades";

// Coding has no natural K-7 grade mapping this early (see belt-path.tsx's
// identical suppression) — always show the belt name for it, even in
// grades mode.
function gradeFor(subject: Subject, beltIndex: number): string {
  return gradeLabel(getCurriculumTier(subject, getBeltDifficulty(levelForBeltIndex(beltIndex))).grade);
}

function captionFor(subject: Subject, beltIndex: number, mode: CaptionMode): string {
  const belt = BELTS[beltIndex]!;
  if (mode === "belts" || subject === "coding") return belt.name;
  return gradeFor(subject, beltIndex);
}

interface BeltPickerProps {
  subject: Subject;
  label: string;
  value: number;
  onChange: (beltIndex: number) => void;
  captionMode: CaptionMode;
  disabled?: boolean | undefined;
}

export function BeltPicker({ subject, label, value, onChange, captionMode, disabled }: BeltPickerProps) {
  function handleKeyDown(e: React.KeyboardEvent, index: number) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = e.key === "ArrowRight" ? (index + 1) % BELTS.length : (index - 1 + BELTS.length) % BELTS.length;
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] text-kid-text-tertiary">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {BELTS.map((belt, i) => {
          const selected = i === value;
          return (
            <button
              key={belt.name}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={
                captionMode === "grades" && subject !== "coding"
                  ? `${belt.name}, ${gradeFor(subject, i)}`
                  : belt.name
              }
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(i)}
              onKeyDown={(e) => handleKeyDown(e, i)}
              className="flex flex-col items-center gap-0.5 p-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
            >
              <span
                aria-hidden="true"
                className={`w-7 h-7 rounded-full flex items-center justify-center ${selected ? "ring-2 ring-brand-400" : ""}`}
                style={{ background: belt.swatch ?? belt.hex }}
              >
                {selected && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={readableTextOn(belt.hex)}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </span>
              <span className="text-[9px] text-kid-text-tertiary leading-tight text-center w-14 whitespace-nowrap overflow-hidden text-ellipsis">
                {captionFor(subject, i, captionMode)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface BeltPickerGroupProps {
  beltIndices: Record<Subject, number>;
  onChange: (subject: Subject, beltIndex: number) => void;
  disabled?: boolean | undefined;
}

export function BeltPickerGroup({ beltIndices, onChange, disabled }: BeltPickerGroupProps) {
  const [captionMode, setCaptionMode] = useState<CaptionMode>("belts");

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Belt picker caption style" className="flex gap-1 self-start">
        {(["belts", "grades"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={captionMode === mode}
            onClick={() => setCaptionMode(mode)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              captionMode === mode ? "bg-brand-400/14 text-brand-400" : "bg-kid-surface-sunken text-kid-text-tertiary"
            }`}
          >
            {mode === "belts" ? "Belts" : "Grades"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SUBJECTS.map((subject) => (
          <BeltPicker
            key={subject}
            subject={subject}
            label={SUBJECT_CONFIG[subject].label}
            value={beltIndices[subject]}
            onChange={(i) => onChange(subject, i)}
            captionMode={captionMode}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}

import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

const STYLES = {
  math:    { bg: "#4ade80", text: "#14532d", detail: "#15803d" },
  reading: { bg: "#38bdf8", text: "#0c4a6e", detail: "#075985" },
  science: { bg: "#a78bfa", text: "#4c1d95", detail: "#5b21b6" },
  writing: { bg: "#fb7185", text: "#881337", detail: "#9f1239" },
  coding:  { bg: "#fbbf24", text: "#78350f", detail: "#92400e" },
} satisfies Record<Subject, { bg: string; text: string; detail: string }>;

interface SubjectTileProps {
  subject: Subject;
  beltName: string;
  levelWithinBelt: number;
  levelsPerBelt: number;
  progressPct: number;
}

export function SubjectTile({ subject, beltName, levelWithinBelt, levelsPerBelt, progressPct }: SubjectTileProps) {
  const s = STYLES[subject];
  const { label, Icon } = SUBJECT_CONFIG[subject];

  return (
    <Link
      href={`/play/${subject}`}
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "14px",
        background: s.bg,
        borderRadius: "var(--kid-radius-tile)",
        minHeight: "120px",
        textDecoration: "none",
        color: s.text,
        transition: "opacity .15s ease",
      }}
      className="hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: "rgba(255,255,255,.92)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: s.detail,
        }}
      >
        <Icon />
      </div>
      <div>
        <div style={{ fontWeight: 800, fontSize: "16px", lineHeight: 1.3, marginBottom: 6 }}>
          {label}
        </div>
        <div
          style={{
            width: "100%",
            height: 5,
            borderRadius: 3,
            background: "rgba(255,255,255,.25)",
            overflow: "hidden",
            marginBottom: 4,
          }}
        >
          <div
            style={{
              height: "100%",
              borderRadius: 3,
              background: s.detail,
              width: `${progressPct}%`,
            }}
          />
        </div>
        <div style={{ fontWeight: 700, fontSize: "11px", color: s.detail }}>
          {beltName} · Lv {levelWithinBelt}/{levelsPerBelt}
        </div>
      </div>
    </Link>
  );
}

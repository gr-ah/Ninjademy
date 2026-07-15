import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { SUBJECT_CONFIG } from "@/lib/subject-config";
import { soundManager } from "@/lib/sound/sound-manager";

const STYLES = {
  math:    { bg: "var(--color-subject-math)",    text: "var(--color-subject-math-text)",    detail: "var(--color-subject-math-detail)" },
  reading: { bg: "var(--color-subject-reading)", text: "var(--color-subject-reading-text)", detail: "var(--color-subject-reading-detail)" },
  science: { bg: "var(--color-subject-science)", text: "var(--color-subject-science-text)", detail: "var(--color-subject-science-detail)" },
  writing: { bg: "var(--color-subject-writing)", text: "var(--color-subject-writing-text)", detail: "var(--color-subject-writing-detail)" },
  coding:  { bg: "var(--color-subject-coding)",  text: "var(--color-subject-coding-text)",  detail: "var(--color-subject-coding-detail)" },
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
      href={`/subject/${subject}`}
      onClick={() => soundManager.play("dojoSelect")}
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

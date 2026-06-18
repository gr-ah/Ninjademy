import type { Subject } from "@ninjademy/types";

export const SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];
export const XP_PER_LEVEL = 100;

export const SUBJECT_CONFIG: Record<Subject, { label: string; color: string }> = {
  math:    { label: "Math",    color: "#4ade80" },
  reading: { label: "Reading", color: "#38bdf8" },
  science: { label: "Science", color: "#a78bfa" },
  writing: { label: "Writing", color: "#fb7185" },
  coding:  { label: "Coding",  color: "#fbbf24" },
};

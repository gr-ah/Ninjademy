import type { Subject } from "@ninjademy/types";

export const SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];
export const XP_PER_LEVEL = 100;

export const SUBJECT_CONFIG: Record<Subject, {
  label: string;
  Icon: () => React.JSX.Element;
  textColor: string;
  barColor: string;
  chartColor: string;
}> = {
  math:    { label: "Math",    Icon: MathIcon,    textColor: "text-subject-math",    barColor: "bg-subject-math",    chartColor: "#4ade80" },
  reading: { label: "Reading", Icon: ReadingIcon, textColor: "text-subject-reading", barColor: "bg-subject-reading", chartColor: "#38bdf8" },
  science: { label: "Science", Icon: ScienceIcon, textColor: "text-subject-science", barColor: "bg-subject-science", chartColor: "#a78bfa" },
  writing: { label: "Writing", Icon: WritingIcon, textColor: "text-subject-writing", barColor: "bg-subject-writing", chartColor: "#fb7185" },
  coding:  { label: "Coding",  Icon: CodingIcon,  textColor: "text-subject-coding",  barColor: "bg-subject-coding",  chartColor: "#fbbf24" },
};

function MathIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

function ReadingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h5a2 2 0 0 1 2 2v10a2 2 0 0 0-2-2H4V4z" />
      <path d="M16 4h-5a2 2 0 0 0-2 2v10a2 2 0 0 1 2-2h5V4z" />
    </svg>
  );
}

function ScienceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3h4M9 3v5l-5 9h12l-5-9V3" />
    </svg>
  );
}

function WritingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3l3 3-9.5 9.5H4v-3.5L13.5 3z" />
      <path d="M12 5l3 3" />
    </svg>
  );
}

function CodingIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 6l-4 4 4 4M13 6l4 4-4 4" />
      <path d="M11 4l-2 12" />
    </svg>
  );
}

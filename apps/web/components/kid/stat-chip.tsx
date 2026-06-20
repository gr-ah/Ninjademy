import type { CSSProperties } from "react";

type Tone = "neutral" | "amber" | "brand" | "accent";

const TONES: Record<Tone, { bg: string; color: string }> = {
  neutral: { bg: "rgba(183,178,220,.12)", color: "var(--color-kid-text-secondary)" },
  amber:   { bg: "rgba(245,158,11,.14)",  color: "var(--color-accent-bright)" },
  brand:   { bg: "rgba(34,197,94,.14)",   color: "var(--color-brand-400)" },
  accent:  { bg: "rgba(251,113,133,.14)", color: "var(--color-subject-writing)" },
};

interface StatChipProps {
  children: string | number;
  tone?: Tone;
  icon?: React.JSX.Element | null;
  style?: CSSProperties;
}

export function StatChip({ children, tone = "neutral", icon, style }: StatChipProps) {
  const t = TONES[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        fontFamily: "var(--font-kid)",
        fontSize: 12,
        fontWeight: 700,
        lineHeight: 1.35,
        padding: "5px 10px",
        borderRadius: "var(--kid-radius-pill)",
        background: t.bg,
        color: t.color,
        ...style,
      }}
    >
      {icon ?? null}
      {children}
    </span>
  );
}

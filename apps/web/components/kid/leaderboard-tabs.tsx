import Link from "next/link";
import type { LeaderboardPeriod, Subject } from "@ninjademy/types";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

const PERIODS: { value: LeaderboardPeriod; label: string }[] = [
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All-Time" },
];

interface Props {
  period: LeaderboardPeriod;
  subject: Subject | null;
}

function pillStyle(active: boolean): React.CSSProperties {
  return {
    display: "inline-block",
    padding: "6px 12px",
    borderRadius: "var(--kid-radius-pill)",
    fontSize: 12,
    fontWeight: 700,
    textDecoration: "none",
    border: active ? "1px solid var(--color-brand-400)" : "1px solid var(--kid-border-strong)",
    background: active ? "var(--color-brand-400)" : "var(--color-kid-surface)",
    color: active ? "#fff" : "var(--color-kid-text-secondary)",
  };
}

export function LeaderboardTabs({ period, subject }: Props) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={`/leaderboard?period=${p.value}${subject ? `&subject=${subject}` : ""}`}
            style={pillStyle(p.value === period)}
          >
            {p.label}
          </Link>
        ))}
      </div>
      <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href={`/leaderboard?period=${period}`} style={pillStyle(subject === null)}>
          All
        </Link>
        {Object.entries(SUBJECT_CONFIG).map(([key, config]) => (
          <Link
            key={key}
            href={`/leaderboard?period=${period}&subject=${key}`}
            style={pillStyle(subject === key)}
          >
            {config.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

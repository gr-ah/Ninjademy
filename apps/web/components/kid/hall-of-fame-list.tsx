import type { HallOfFameEntry } from "@ninjademy/types";
import { BELTS, readableTextOn } from "@/lib/belts";

const BLACK_BELT = BELTS[9]!;

interface Props {
  entries: HallOfFameEntry[];
  subjectLabel: string;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(iso)
  );
}

export function HallOfFameList({ entries, subjectLabel }: Props) {
  if (entries.length === 0) {
    return (
      <p style={{ textAlign: "center", fontSize: 13, color: "var(--color-kid-text-secondary)", padding: "24px 0" }}>
        No one has reached Black Belt in {subjectLabel} yet — be the first!
      </p>
    );
  }

  const founder = entries[0]!;
  const rest = entries.slice(1);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: 4,
          padding: "24px 20px",
          borderRadius: "var(--kid-radius-card)",
          background: BLACK_BELT.hex,
          border: "1px solid var(--kid-border-strong)",
        }}
      >
        <span style={{ fontSize: 32, lineHeight: 1 }}>👑</span>
        <p style={{ fontWeight: 800, fontSize: 16, color: readableTextOn(BLACK_BELT.hex) }}>
          {founder.displayName}
        </p>
        <p style={{ fontSize: 12, fontWeight: 700, color: readableTextOn(BLACK_BELT.hex), opacity: 0.85 }}>
          1st Black Belt in {subjectLabel}
        </p>
        <p style={{ fontSize: 11, color: readableTextOn(BLACK_BELT.hex), opacity: 0.7 }}>
          {formatDate(founder.achievedAt)}
        </p>
      </div>

      {rest.length > 0 && (
        <ol style={{ display: "flex", flexDirection: "column", gap: 6, listStyle: "none", padding: 0, margin: 0 }}>
          {rest.map((entry, i) => (
            <li
              key={entry.userId}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                borderRadius: "var(--kid-radius-card)",
                background: "var(--color-kid-surface)",
                border: "1px solid var(--kid-border-strong)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontWeight: 800, fontSize: 13, color: "var(--color-kid-text-tertiary)", width: 24 }}>
                  #{i + 2}
                </span>
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--color-kid-text)" }}>
                  {entry.displayName}
                </span>
              </div>
              <span style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
                {formatDate(entry.achievedAt)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

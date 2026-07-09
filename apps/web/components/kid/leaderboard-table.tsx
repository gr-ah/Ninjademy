import type { LeaderboardEntry, MyLeaderboardRank } from "@ninjademy/types";

interface Props {
  entries: LeaderboardEntry[];
  currentUserId: string;
  myRank: MyLeaderboardRank;
}

function rowStyle(isMe: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 14px",
    borderRadius: "var(--kid-radius-card)",
    background: isMe ? "rgba(241,173,116,.14)" : "var(--color-kid-surface)",
    border: isMe ? "1px solid var(--color-brand-400)" : "1px solid var(--kid-border-strong)",
  };
}

export function LeaderboardTable({ entries, currentUserId, myRank }: Props) {
  const isInTop = entries.some((e) => e.userId === currentUserId);

  if (entries.length === 0) {
    return (
      <p style={{ textAlign: "center", fontSize: 13, color: "var(--color-kid-text-secondary)", padding: "24px 0" }}>
        No one has earned XP here yet — be the first!
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {entries.map((entry) => (
        <div key={entry.userId} style={rowStyle(entry.userId === currentUserId)}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontWeight: 800, fontSize: 13, color: "var(--color-kid-text-tertiary)", width: 24 }}>
              #{entry.rank}
            </span>
            <span style={{ fontWeight: 700, fontSize: 13, color: "var(--color-kid-text)" }}>
              {entry.displayName}
            </span>
          </div>
          <span style={{ fontWeight: 800, fontSize: 13, color: "var(--color-accent-bright)" }}>
            {entry.xp} XP
          </span>
        </div>
      ))}

      {!isInTop && myRank.rank !== null && (
        <div style={{ ...rowStyle(true), marginTop: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: "var(--color-kid-text)" }}>
            Your rank: #{myRank.rank}
          </span>
          <span style={{ fontWeight: 800, fontSize: 13, color: "var(--color-accent-bright)" }}>
            {myRank.xp} XP
          </span>
        </div>
      )}
    </div>
  );
}

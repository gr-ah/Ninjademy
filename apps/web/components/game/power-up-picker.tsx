import { KidButton } from "@/components/kid/kid-button";

export type PowerUp = "double_xp" | "skip_wrong";

interface PowerUpPickerProps {
  allowSkipWrong: boolean;
  loading: boolean;
  onSelect: (powerUp: PowerUp) => void;
}

// Shown before a "boss" question (every CHUNK_SIZE-th first attempt in a
// level). Server independently re-derives boss-eligibility before honoring
// either choice — see app/api/sessions/[id]/answer/route.ts and hint/route.ts.
export function PowerUpPicker({ allowSkipWrong, loading, onSelect }: PowerUpPickerProps) {
  return (
    <div
      style={{
        background: "var(--color-kid-surface)",
        border: "1px solid var(--kid-border-strong)",
        borderRadius: "var(--kid-radius-card)",
        padding: "28px 24px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <p style={{ fontWeight: 800, fontSize: 22, color: "var(--color-accent-bright)", margin: 0 }}>
        Boss question!
      </p>
      <p style={{ fontSize: 14, color: "var(--color-kid-text-secondary)", margin: 0 }}>
        Pick a power-up before you answer.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <KidButton onClick={() => onSelect("double_xp")} disabled={loading}>
          ⚡ Double XP
        </KidButton>
        {allowSkipWrong && (
          <KidButton
            onClick={() => onSelect("skip_wrong")}
            disabled={loading}
            style={{ background: "var(--color-kid-surface-raised)", color: "var(--color-kid-text)" }}
          >
            {loading ? "Loading…" : "🎯 Skip one wrong answer"}
          </KidButton>
        )}
      </div>
    </div>
  );
}

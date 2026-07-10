import { CHUNK_SIZE } from "@/lib/belts";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
}

// Replaces the old flat progress bar with a chunked node path — one circle
// per CHUNK_SIZE questions, matching the boss-question cadence. Purely a
// derived view of firstAttemptsAnswered; no new state to track.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered }: LevelPathProps) {
  const nodeCount = Math.ceil(questionsPerLevel / CHUNK_SIZE);
  const currentChunk = Math.min(Math.floor(firstAttemptsAnswered / CHUNK_SIZE), nodeCount - 1);
  const withinChunk = Math.min(firstAttemptsAnswered - currentChunk * CHUNK_SIZE, CHUNK_SIZE);

  return (
    <div style={{ display: "flex", gap: 6 }} role="progressbar" aria-label="Progress toward leveling up" aria-valuenow={firstAttemptsAnswered} aria-valuemin={0} aria-valuemax={questionsPerLevel}>
      {Array.from({ length: nodeCount }, (_, i) => {
        const status = i < currentChunk ? "done" : i === currentChunk ? "current" : "locked";
        return (
          <div
            key={i}
            style={{
              position: "relative",
              width: 18,
              height: 18,
              borderRadius: "50%",
              background:
                status === "done" ? "var(--color-brand-400)" : status === "current" ? "var(--kid-border)" : "var(--kid-border)",
              opacity: status === "locked" ? 0.5 : 1,
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {status === "done" && (
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#0a2e17" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            )}
            {status === "current" && (
              <div
                style={{
                  width: `${Math.max((withinChunk / CHUNK_SIZE) * 100, 12)}%`,
                  height: "100%",
                  borderRadius: "50%",
                  background: "var(--color-brand-400)",
                  transition: "width .3s ease",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

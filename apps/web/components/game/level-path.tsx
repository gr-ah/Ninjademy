"use client";

import { useEffect, useState } from "react";
import { CHUNK_SIZE } from "@/lib/belts";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
}

type QuestionStatus = "done" | "current" | "locked";

function statusFor(question: number, firstAttemptsAnswered: number): QuestionStatus {
  return question <= firstAttemptsAnswered ? "done" : question === firstAttemptsAnswered + 1 ? "current" : "locked";
}

// One node per question, clustered in groups of CHUNK_SIZE for scannability —
// tapping any node (including locked ones) previews its status below; it
// never reveals a future prompt/answer, only done/current/locked.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered }: LevelPathProps) {
  const current = Math.min(firstAttemptsAnswered + 1, questionsPerLevel);
  const [selected, setSelected] = useState(current);

  // Re-follow the current question whenever it changes (i.e. on advance) —
  // a manually-previewed node shouldn't stay pinned across questions.
  useEffect(() => {
    setSelected(current);
  }, [current]);

  const status = statusFor(selected, firstAttemptsAnswered);
  const clusterCount = Math.ceil(questionsPerLevel / CHUNK_SIZE);

  return (
    <div>
      <div style={{ display: "flex", gap: 14, overflowX: "auto", padding: "16px 2px 6px" }}>
        {Array.from({ length: clusterCount }, (_, c) => {
          const start = c * CHUNK_SIZE + 1;
          const end = Math.min(start + CHUNK_SIZE - 1, questionsPerLevel);
          const items = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          return (
            <div
              key={c}
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 5,
                paddingRight: c < clusterCount - 1 ? 10 : 0,
                borderRight: c < clusterCount - 1 ? "1px dashed var(--kid-border-strong)" : "none",
              }}
            >
              {items.map((q) => {
                const st = statusFor(q, firstAttemptsAnswered);
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setSelected(q)}
                    aria-label={`Question ${q}${st === "locked" ? ", locked" : st === "current" ? ", current" : ", completed"}`}
                    aria-pressed={selected === q}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    style={{
                      flexShrink: 0,
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 9.5,
                      fontWeight: 800,
                      background:
                        st === "done"
                          ? "rgba(74,222,128,.16)"
                          : st === "current"
                            ? "var(--color-accent-bright)"
                            : "var(--color-kid-surface-raised)",
                      color:
                        st === "done"
                          ? "var(--color-brand-400)"
                          : st === "current"
                            ? "#3a2604"
                            : "var(--color-kid-text-tertiary)",
                      opacity: st === "locked" ? 0.4 : 1,
                      border: selected === q ? "2px solid var(--color-accent-bright)" : "2px solid transparent",
                      cursor: "pointer",
                      transform: q % 2 === 1 ? "translateY(-5px)" : undefined,
                      transition: "transform .12s ease",
                    }}
                  >
                    {q}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 12,
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border-strong)",
          borderRadius: "var(--kid-radius-tile)",
          padding: "10px 14px",
        }}
      >
        <p style={{ fontWeight: 800, fontSize: 13, color: "var(--color-kid-text)", margin: "0 0 3px" }}>
          Question {selected}
        </p>
        <p style={{ fontSize: 11, color: "var(--color-kid-text-secondary)", margin: 0 }}>
          {status === "locked"
            ? `🔒 Locked — answer question ${selected - 1} to unlock`
            : status === "current"
              ? "You're here"
              : "Completed"}
        </p>
      </div>
    </div>
  );
}

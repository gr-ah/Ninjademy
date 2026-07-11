"use client";

import { useEffect, useState } from "react";
import { CHUNK_SIZE } from "@/lib/belts";
import { streakMultiplier, STREAK_TIER_1 } from "@/lib/streak";

interface LevelPathProps {
  questionsPerLevel: number;
  firstAttemptsAnswered: number;
  streak: number;
}

type QuestionStatus = "done" | "current" | "locked";

const PAGE_SIZE = 10;

function statusFor(question: number, firstAttemptsAnswered: number): QuestionStatus {
  return question <= firstAttemptsAnswered ? "done" : question === firstAttemptsAnswered + 1 ? "current" : "locked";
}

// Paged in windows of PAGE_SIZE (clustered in groups of CHUNK_SIZE within a
// page) so node size never has to shrink to fit — tapping any node, including
// locked ones, previews its status below without ever revealing a future
// prompt/answer.
export function LevelPath({ questionsPerLevel, firstAttemptsAnswered, streak }: LevelPathProps) {
  const current = Math.min(firstAttemptsAnswered + 1, questionsPerLevel);
  const totalPages = Math.ceil(questionsPerLevel / PAGE_SIZE);
  const currentPage = Math.floor((current - 1) / PAGE_SIZE);
  const [page, setPage] = useState(currentPage);
  const [selected, setSelected] = useState(current);

  // Re-follow the current question's page whenever it changes (i.e. on
  // advance) — a manually-paged/previewed node shouldn't stay pinned once
  // the student moves to a new question.
  useEffect(() => {
    setPage(currentPage);
    setSelected(current);
  }, [current, currentPage]);

  const status = statusFor(selected, firstAttemptsAnswered);
  const pageStart = page * PAGE_SIZE;
  const pageEnd = Math.min(pageStart + PAGE_SIZE, questionsPerLevel);
  const clusterCount = Math.ceil((pageEnd - pageStart) / CHUNK_SIZE);

  const showStreak = streak >= STREAK_TIER_1;
  const showPager = totalPages > 1;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 14, padding: "22px 2px 12px" }}>
        {Array.from({ length: clusterCount }, (_, c) => {
          const start = pageStart + c * CHUNK_SIZE + 1;
          const end = Math.min(start + CHUNK_SIZE - 1, pageEnd);
          const items = Array.from({ length: end - start + 1 }, (_, i) => start + i);
          return (
            <div
              key={c}
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                flex: 1,
                paddingRight: c < clusterCount - 1 ? 14 : 0,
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
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 13,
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
                      transform: q % 2 === 1 ? "translateY(-9px)" : undefined,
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

      {(showStreak || showPager) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", marginTop: 4 }}>
          <div style={{ justifySelf: "start" }}>
            {showStreak && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  flexShrink: 0,
                  background: "rgba(245,158,11,.14)",
                  border: "1px solid rgba(245,158,11,.28)",
                  borderRadius: 999,
                  padding: "3px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#fbbf24",
                  whiteSpace: "nowrap",
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2c0 6-6 8-6 14a6 6 0 0 0 12 0c0-6-6-8-6-14z" />
                  <path d="M12 12c0 3-2 4-2 7a2 2 0 0 0 4 0c0-3-2-4-2-7z" />
                </svg>
                {streak} streak{` · ${streakMultiplier(streak)}×`}
              </div>
            )}
          </div>
          <div style={{ justifySelf: "center" }}>
            {showPager && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 0}
                  aria-label="Previous 10 questions"
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "var(--color-kid-surface-raised)",
                    border: "1px solid var(--kid-border-strong)",
                    color: "var(--color-kid-text-secondary)",
                    fontSize: 11,
                    cursor: page === 0 ? "default" : "pointer",
                    opacity: page === 0 ? 0.3 : 1,
                  }}
                >
                  ‹
                </button>
                <div style={{ display: "flex", gap: 5 }} aria-hidden="true">
                  {Array.from({ length: totalPages }, (_, p) => (
                    <div
                      key={p}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: p === page ? "var(--color-brand-400)" : "var(--kid-border-strong)",
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page === totalPages - 1}
                  aria-label="Next 10 questions"
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "var(--color-kid-surface-raised)",
                    border: "1px solid var(--kid-border-strong)",
                    color: "var(--color-kid-text-secondary)",
                    fontSize: 11,
                    cursor: page === totalPages - 1 ? "default" : "pointer",
                    opacity: page === totalPages - 1 ? 0.3 : 1,
                  }}
                >
                  ›
                </button>
              </div>
            )}
          </div>
          <div />
        </div>
      )}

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

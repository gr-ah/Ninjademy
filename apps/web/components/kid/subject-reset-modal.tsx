"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { BELTS, LEVELS_PER_BELT, getBeltIndexForLevel } from "@/lib/belts";

interface SubjectResetModalProps {
  subject: Subject;
  currentLevel: number;
  onClose: () => void;
}

export function SubjectResetModal({ subject, currentLevel, onClose }: SubjectResetModalProps) {
  const router = useRouter();
  const reachedBelts = BELTS.slice(0, getBeltIndexForLevel(currentLevel) + 1);
  const [confirmIndex, setConfirmIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstFocusRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstFocusRef.current?.focus();
  }, [confirmIndex]);

  async function handleConfirm() {
    if (confirmIndex === null) return;
    setLoading(true);
    setError(null);
    try {
      const targetLevel = confirmIndex * LEVELS_PER_BELT + 1;
      const res = await fetch(`/api/subject-levels/${subject}/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLevel }),
      });
      const json = await res.json() as ApiResponse<{ level: number; xp: number }>;
      if (!res.ok || json.error) throw new Error(json.error ?? "Reset failed");
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(24,22,52,.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        zIndex: 50,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-modal-title"
        style={{
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border-strong)",
          borderRadius: "var(--kid-radius-modal)",
          padding: "28px 24px",
          maxWidth: 360,
          width: "100%",
        }}
      >
        {confirmIndex === null ? (
          <>
            <p
              id="reset-modal-title"
              style={{ fontFamily: "var(--font-kid)", fontWeight: 800, fontSize: 20, color: "var(--color-kid-text)", marginBottom: 4 }}
            >
              Reset progress
            </p>
            <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
              Pick a belt to restart from. You&apos;ll go back to level 1 of that belt with 0 XP — this can&apos;t be undone.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
              {reachedBelts.map((belt, i) => (
                <button
                  key={belt.name}
                  ref={i === 0 ? firstFocusRef : undefined}
                  type="button"
                  onClick={() => setConfirmIndex(i)}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    borderRadius: 10,
                    border: "1px solid var(--kid-border-strong)",
                    background: "var(--color-kid-surface-raised)",
                    color: "var(--color-kid-text)",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{belt.name}</span>
                  <span style={{ fontSize: 12, color: "var(--color-kid-text-tertiary)" }}>Reset here</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{
                width: "100%",
                padding: "10px 0",
                borderRadius: "var(--kid-radius-pill)",
                border: "none",
                background: "transparent",
                color: "var(--color-kid-text-tertiary)",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <p
              id="reset-modal-title"
              style={{ fontFamily: "var(--font-kid)", fontWeight: 800, fontSize: 20, color: "var(--color-kid-text)", marginBottom: 4 }}
            >
              Are you sure?
            </p>
            <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
              Resetting to {reachedBelts[confirmIndex]!.name} sets your level back to Lv 1 of that belt and your XP to 0. This can&apos;t be undone.
            </p>
            {error && (
              <p role="alert" style={{ fontSize: 12, color: "var(--color-error)", marginBottom: 12 }}>
                {error}
              </p>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                ref={firstFocusRef}
                type="button"
                onClick={() => setConfirmIndex(null)}
                disabled={loading}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                style={{
                  flex: 1,
                  padding: "12px 0",
                  borderRadius: "var(--kid-radius-pill)",
                  border: "1px solid var(--kid-border-strong)",
                  background: "transparent",
                  color: "var(--color-kid-text)",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: loading ? "default" : "pointer",
                  opacity: loading ? 0.6 : 1,
                }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={loading}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                style={{
                  flex: 1,
                  padding: "12px 0",
                  borderRadius: "var(--kid-radius-pill)",
                  border: "none",
                  background: "var(--color-error)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: loading ? "default" : "pointer",
                  opacity: loading ? 0.6 : 1,
                }}
              >
                {loading ? "Resetting…" : "Reset"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

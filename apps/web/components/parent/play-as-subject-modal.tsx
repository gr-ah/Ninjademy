"use client";

import { useEffect, useRef, useTransition } from "react";
import type { Subject } from "@ninjademy/types";
import { switchToChild } from "@/app/(app)/parent/actions";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

interface PlayAsSubjectModalProps {
  childId: string;
  childName: string;
  subject: Subject;
  onClose: () => void;
}

export function PlayAsSubjectModal({ childId, childName, subject, onClose }: PlayAsSubjectModalProps) {
  const [isPending, startTransition] = useTransition();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const { label } = SUBJECT_CONFIG[subject];

  useEffect(() => {
    confirmRef.current?.focus();
  }, []);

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
        aria-labelledby="play-as-modal-title"
        style={{
          background: "var(--color-kid-surface)",
          border: "1px solid var(--kid-border-strong)",
          borderRadius: "var(--kid-radius-modal)",
          padding: "28px 24px",
          maxWidth: 360,
          width: "100%",
        }}
      >
        <p
          id="play-as-modal-title"
          style={{ fontFamily: "var(--font-kid)", fontWeight: 800, fontSize: 20, color: "var(--color-kid-text)", marginBottom: 4 }}
        >
          Play as {childName}?
        </p>
        <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
          You&apos;ll switch into {childName}&apos;s view and land on their {label} screen. You can switch back from there.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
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
              cursor: isPending ? "default" : "pointer",
              opacity: isPending ? 0.6 : 1,
            }}
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => startTransition(() => switchToChild(childId, subject))}
            disabled={isPending}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={{
              flex: 1,
              padding: "12px 0",
              borderRadius: "var(--kid-radius-pill)",
              border: "none",
              background: "var(--color-kid-action, #16a34a)",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              cursor: isPending ? "default" : "pointer",
              opacity: isPending ? 0.6 : 1,
            }}
          >
            {isPending ? "Switching…" : `▶ Play as ${childName}`}
          </button>
        </div>
      </div>
    </div>
  );
}

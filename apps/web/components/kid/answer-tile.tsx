"use client";

import type { MouseEventHandler, CSSProperties } from "react";

interface AnswerTileProps {
  selected?: boolean;
  correct?: boolean;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  role?: string;
  "aria-checked"?: boolean | "true" | "false" | "mixed";
  children?: string | number | null;
}

export function AnswerTile({ selected = false, correct = false, children, style, ...rest }: AnswerTileProps) {
  let background = "var(--color-kid-surface-raised, #2e2a60)";
  let border = "1px solid var(--kid-border, rgba(255,255,255,.08))";
  let color = "var(--color-kid-text-tile, #c9c4ea)";

  if (correct) {
    background = "var(--color-kid-action, #a95d1e)";
    border = "2px solid var(--color-brand-400, #f1ad74)";
    color = "#fff";
  } else if (selected) {
    background = "rgba(241, 173, 116, 0.08)";
    border = "2px solid var(--color-brand-400, #f1ad74)";
    color = "var(--color-kid-text, #f6f4ff)";
  }

  return (
    <button
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        minHeight: 56,
        padding: "12px 16px",
        fontFamily: "var(--font-kid)",
        fontSize: 15,
        fontWeight: 700,
        color,
        background,
        border,
        borderRadius: "var(--kid-radius-tile)",
        cursor: "pointer",
        transition: "background-color .15s ease, border-color .15s ease",
        textAlign: "center",
        boxSizing: "border-box",
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

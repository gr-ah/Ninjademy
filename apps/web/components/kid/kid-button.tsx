"use client";

import { type ButtonHTMLAttributes } from "react";

interface KidButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  size?: "md" | "lg";
  children?: string | number;
}

export function KidButton({ children, size = "md", style, ...rest }: KidButtonProps) {
  const padding = size === "lg" ? "16px 40px" : "14px 32px";

  return (
    <button
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        fontFamily: "var(--font-kid)",
        fontSize: 16,
        fontWeight: 700,
        lineHeight: 1,
        padding,
        minHeight: 56,
        borderRadius: "var(--kid-radius-pill)",
        background: "var(--color-kid-action, #db3b2a)",
        color: "#fff",
        border: "none",
        cursor: "pointer",
        transition: "background-color .12s ease",
        ...style,
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action-hover, #b32e20)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.background = "var(--color-kid-action, #db3b2a)";
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

"use client";
import { useState, useEffect } from "react";
import { ThemeToggle } from "@/components/theme-toggle";

function MochiSvg({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mochi the Ninjademy mascot"
    >
      <path d="M34 30 L18 38 L28 8 Z" fill="#E8924A" />
      <path d="M66 30 L82 38 L72 8 Z" fill="#E8924A" />
      <ellipse cx="50" cy="54" rx="38" ry="35" fill="#E8924A" />
      <ellipse cx="50" cy="68" rx="22" ry="16" fill="#F7EFE1" />
      <ellipse cx="40" cy="56" rx="4" ry="5" fill="#33333A" />
      <ellipse cx="60" cy="56" rx="4" ry="5" fill="#33333A" />
      <ellipse cx="50" cy="66" rx="4.5" ry="3" fill="#33333A" />
      <path d="M15 46 Q50 34 85 46 L85 54 Q50 42 15 54 Z" fill="#facc15" />
    </svg>
  );
}

const NAV_LINKS = ["How it works", "Subjects", "For parents"] as const;

export function NavBar() {
  const [showCta, setShowCta] = useState(false);

  useEffect(() => {
    // Lazy lookup: hero may not be in the DOM yet when NavBar hydrates (streaming SSR)
    const check = () => {
      const hero = document.getElementById("hero-section");
      setShowCta(!!hero && hero.getBoundingClientRect().bottom < 64);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  return (
    <nav
      aria-label="Main"
      data-show-cta={showCta ? "true" : "false"}
      style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "18px 48px",
        background: "var(--color-kid-surface)",
        backdropFilter: "blur(16px)",
        borderBottom: "1px solid var(--kid-border)",
      }}
    >
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontSize: 20,
          fontWeight: 900,
          color: "#4ade80",
          background: "none",
          border: "none",
          padding: 0,
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        <MochiSvg size={26} />
        Ninjademy
      </button>

      <ul style={{ display: "flex", gap: 32, listStyle: "none", margin: 0, padding: 0, alignItems: "center" }}>
        {NAV_LINKS.map((label) => (
          <li key={label}>
            <a
              href={`#${label.toLowerCase().replace(/ /g, "-")}`}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded"
              style={{ textDecoration: "none", color: "var(--color-kid-text-secondary)", fontSize: 14, fontWeight: 700 }}
            >
              {label}
            </a>
          </li>
        ))}
        {/* Divider */}
        <li aria-hidden="true" style={{ width: 1, height: 16, background: "var(--kid-border-strong)" }} />
        <li>
          <a
            href="#sign-in"
            style={{
              textDecoration: "none",
              color: "var(--color-kid-text)",
              fontSize: 14,
              fontWeight: 700,
              borderBottom: "1px solid var(--kid-border-strong)",
              paddingBottom: 1,
            }}
          >
            Sign in
          </a>
        </li>
      </ul>

      {/* Right cluster — theme switch sits in the top-right corner; the CTA
          fades in to its left once the hero scrolls out of view. */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <a
          href="#sign-in"
          aria-hidden={!showCta}
          tabIndex={showCta ? 0 : -1}
          style={{
            textDecoration: "none",
            background: "#22c55e",
            color: "#fff",
            fontSize: 14,
            fontWeight: 800,
            padding: "10px 22px",
            borderRadius: 999,
            boxShadow: "0 0 20px rgba(34,197,94,0.4)",
            opacity: showCta ? 1 : 0,
            transform: showCta ? "translateX(0) scale(1)" : "translateX(8px) scale(0.95)",
            transition: "opacity 0.3s ease, transform 0.3s ease",
            pointerEvents: showCta ? "auto" : "none",
          }}
        >
          Start free
        </a>
        <ThemeToggle variant="kid" />
      </div>
    </nav>
  );
}

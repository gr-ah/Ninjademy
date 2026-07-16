"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS, useIdleTimeout } from "@/lib/use-idle-timeout";

// Mounted in both authenticated layouts ((app) and (kid)) — both are themed
// with the same --kid-* tokens (see globals.css; the ThemeToggle "app"
// variant is defined but unused everywhere in this codebase), so there's
// only one visual style to match, same as SubjectResetModal.
export function IdleLogoutGuard() {
  const [loggingOut, setLoggingOut] = useState(false);
  const stayActiveButtonRef = useRef<HTMLButtonElement>(null);

  const handleTimeout = useCallback(() => {
    setLoggingOut(true);
    const supabase = createClient();
    // Hard navigation, not router.push — this also clears any client-side
    // state (e.g. an in-progress game session in the Zustand store) rather
    // than leaving it dangling under a signed-out session.
    void supabase.auth.signOut().finally(() => {
      window.location.assign("/");
    });
  }, []);

  const { warning, stayActive } = useIdleTimeout({
    timeoutMs: IDLE_TIMEOUT_MS,
    warningMs: IDLE_WARNING_MS,
    onTimeout: handleTimeout,
  });

  // Matches SubjectResetModal: move focus onto the dialog the moment it
  // appears, since nothing else on the page put it there — without this, a
  // keyboard/screen-reader user gets no signal the warning exists.
  useEffect(() => {
    if (warning) stayActiveButtonRef.current?.focus();
  }, [warning]);

  if (!warning) return null;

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
        zIndex: 100,
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-logout-title"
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
          id="idle-logout-title"
          style={{ fontFamily: "var(--font-kid)", fontWeight: 800, fontSize: 20, color: "var(--color-kid-text)", marginBottom: 4 }}
        >
          Still there?
        </p>
        <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
          You&apos;ve been inactive for a while. For your security, you&apos;ll be signed out shortly.
        </p>
        <button
          ref={stayActiveButtonRef}
          type="button"
          onClick={stayActive}
          disabled={loggingOut}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          style={{
            width: "100%",
            padding: "12px 0",
            borderRadius: "var(--kid-radius-pill)",
            border: "none",
            background: "var(--color-brand-400)",
            color: "#0a0a0a",
            fontSize: 14,
            fontWeight: 700,
            cursor: loggingOut ? "default" : "pointer",
            opacity: loggingOut ? 0.6 : 1,
          }}
        >
          {loggingOut ? "Signing out…" : "I'm still here"}
        </button>
      </div>
    </div>
  );
}

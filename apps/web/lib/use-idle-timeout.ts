"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Security auto-logout: signs an idle user out after IDLE_TIMEOUT_MS with no
// activity, showing a warning IDLE_WARNING_MS before it fires.
export const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
export const IDLE_WARNING_MS = 60 * 1000;

// mousemove is deliberately excluded — it fires continuously and would mean
// resetting two timers on every pixel of motion for a 20-minute timer no one
// needs that granularity on. These events only fire on deliberate input.
const ACTIVITY_EVENTS = ["mousedown", "keydown", "touchstart", "scroll", "wheel"] as const;

interface UseIdleTimeoutOptions {
  timeoutMs: number;
  warningMs: number;
  onTimeout: () => void;
}

export function useIdleTimeout({ timeoutMs, warningMs, onTimeout }: UseIdleTimeoutOptions) {
  const [warning, setWarning] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Keeps reset() referentially stable across renders (see effect below)
  // without going stale when the caller's onTimeout closure changes.
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const reset = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    setWarning(false);
    warningRef.current = setTimeout(() => setWarning(true), Math.max(timeoutMs - warningMs, 0));
    timeoutRef.current = setTimeout(() => onTimeoutRef.current(), timeoutMs);
  }, [timeoutMs, warningMs]);

  useEffect(() => {
    reset();
    // Any tracked activity resets the full timer, including dismissing an
    // already-visible warning — these events only fire on genuine input, so
    // there's no false-positive risk in treating them as "still here".
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, reset, { passive: true }));
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, reset));
    };
  }, [reset]);

  return { warning, stayActive: reset };
}

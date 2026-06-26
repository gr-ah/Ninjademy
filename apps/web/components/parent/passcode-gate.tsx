"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface Props {
  onVerify: (pin: string) => Promise<{ ok: boolean; error: string | null }>;
  onSuccess: () => void;
  onCancel?: () => void;
  title?: string;
  description?: string;
}

export function PasscodeGate({
  onVerify,
  onSuccess,
  onCancel,
  title = "Enter parent passcode",
  description,
}: Props) {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  useEffect(() => {
    refs[0]?.current?.focus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = useCallback(async (pin: string) => {
    setLoading(true);
    setError(null);
    const { ok, error: err } = await onVerify(pin);
    setLoading(false);
    if (ok) {
      onSuccess();
    } else {
      setError(err ?? "Incorrect passcode");
      setDigits(["", "", "", ""]);
      setTimeout(() => refs[0]?.current?.focus(), 50);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onVerify, onSuccess]);

  function handleChange(i: number, val: string) {
    if (!/^\d?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    setError(null);
    if (val && i < 3) {
      refs[i + 1]?.current?.focus();
    }
    if (val && i === 3) {
      const pin = next.join("");
      if (pin.length === 4) submit(pin);
    }
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      refs[i - 1]?.current?.focus();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        style={{
          background: "#1a1928",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 20,
          padding: "32px 28px",
          width: "100%",
          maxWidth: 340,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: 18, fontWeight: 700, color: "#f6f4ff", marginBottom: 6 }}>
            {title}
          </p>
          {description && (
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>{description}</p>
          )}
        </div>

        {/* 4-digit PIN inputs */}
        <div style={{ display: "flex", gap: 12 }}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={refs[i]}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={d}
              disabled={loading}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              style={{
                width: 52,
                height: 60,
                textAlign: "center",
                fontSize: 24,
                fontWeight: 700,
                borderRadius: 12,
                border: error
                  ? "2px solid #f87171"
                  : "2px solid rgba(255,255,255,0.15)",
                background: "rgba(255,255,255,0.06)",
                color: "#f6f4ff",
                outline: "none",
                transition: "border-color 0.15s",
              }}
              aria-label={`Digit ${i + 1}`}
            />
          ))}
        </div>

        {error && (
          <p role="alert" style={{ fontSize: 13, color: "#f87171", marginTop: -8 }}>
            {error}
          </p>
        )}

        {loading && (
          <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)" }}>Verifying…</p>
        )}

        {onCancel && (
          <button
            onClick={onCancel}
            disabled={loading}
            style={{
              fontSize: 13,
              color: "rgba(255,255,255,0.35)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 8px",
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

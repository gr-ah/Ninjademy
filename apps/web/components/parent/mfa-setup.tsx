"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import type { Factor } from "@supabase/supabase-js";

type Mode = "loading" | "idle" | "enrolling" | "enrolled" | "removing";

// The SDK types describe totp.qr_code as raw SVG markup meant to be prepended
// with "data:image/svg+xml;utf-8,", but in practice the value already comes
// back as a full (unencoded, invalid-as-is) data URI with that prefix baked
// in. Strip any such prefix so we always encode just the SVG payload, however
// the field happens to arrive.
function qrCodeToDataUri(qrCode: string): string {
  const commaIndex = qrCode.indexOf(",");
  const hasDataUriPrefix = qrCode.startsWith("data:") && commaIndex !== -1;
  const svgMarkup = hasDataUriPrefix ? qrCode.slice(commaIndex + 1) : qrCode;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

export function MfaSetup() {
  const [mode, setMode] = useState<Mode>("loading");
  const [factor, setFactor] = useState<Factor | null>(null);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data, error: err } = await supabase.auth.mfa.listFactors();
      if (cancelled) return;
      if (err) {
        setError(err.message);
        setMode("idle");
        return;
      }
      const verified = data?.totp[0] ?? null;
      setFactor(verified);
      setMode(verified ? "enrolled" : "idle");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const inputClass =
    "bg-kid-surface-sunken border-none rounded-full px-4 py-2.5 text-sm text-kid-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 w-full tracking-[0.4em] text-center";

  function resetToIdle() {
    setPendingFactorId(null);
    setQrCode(null);
    setSecret(null);
    setCode("");
    setError(null);
    setMode(factor ? "enrolled" : "idle");
  }

  async function handleEnable() {
    setError(null);
    setIsPending(true);

    // A page refresh (or any exit) mid-enrollment loses pendingFactorId, leaving
    // an unverified factor behind. enroll() defaults to an empty friendly_name
    // and Supabase rejects a second factor with the same one, so clear any
    // stray unverified TOTP factor before trying again.
    const { data: existing } = await supabase.auth.mfa.listFactors();
    const stale = existing?.all.find((f) => f.factor_type === "totp" && f.status === "unverified");
    if (stale) {
      await supabase.auth.mfa.unenroll({ factorId: stale.id });
    }

    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Ninjademy",
    });
    setIsPending(false);
    if (err || !data) {
      setError(err?.message ?? "Could not start setup.");
      return;
    }
    setPendingFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
    setMode("enrolling");
  }

  async function handleCancelEnrollment() {
    // Clean up the unverified factor so a retry doesn't pile up abandoned ones.
    if (pendingFactorId) {
      await supabase.auth.mfa.unenroll({ factorId: pendingFactorId });
    }
    setPendingFactorId(null);
    setQrCode(null);
    setSecret(null);
    setCode("");
    setError(null);
    setMode("idle");
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingFactorId) return;
    setError(null);
    setIsPending(true);

    const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
      factorId: pendingFactorId,
    });
    if (challengeErr || !challenge) {
      setIsPending(false);
      setError(challengeErr?.message ?? "Could not verify code.");
      return;
    }

    const { data: verified, error: verifyErr } = await supabase.auth.mfa.verify({
      factorId: pendingFactorId,
      challengeId: challenge.id,
      code,
    });
    setIsPending(false);
    if (verifyErr || !verified) {
      setError(verifyErr?.message ?? "Incorrect code — try again.");
      return;
    }

    const { data: refreshed } = await supabase.auth.mfa.listFactors();
    setFactor(refreshed?.totp[0] ?? null);
    setPendingFactorId(null);
    setQrCode(null);
    setSecret(null);
    setCode("");
    setSuccess("Authenticator app enabled.");
    setMode("enrolled");
  }

  async function handleRemove(e: React.FormEvent) {
    e.preventDefault();
    if (!factor) return;
    setError(null);
    setIsPending(true);

    // Require re-proving possession of the device before turning MFA off —
    // an already-open, already-stepped-up session shouldn't be enough on its
    // own to disable the one thing protecting the account.
    const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
      factorId: factor.id,
    });
    if (challengeErr || !challenge) {
      setIsPending(false);
      setError(challengeErr?.message ?? "Could not verify code.");
      return;
    }
    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId: factor.id,
      challengeId: challenge.id,
      code,
    });
    if (verifyErr) {
      setIsPending(false);
      setError(verifyErr.message ?? "Incorrect code — try again.");
      return;
    }

    const { error: err } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    setIsPending(false);
    if (err) {
      setError(err.message);
      return;
    }
    setFactor(null);
    setCode("");
    setSuccess("Authenticator app removed.");
    setMode("idle");
  }

  if (mode === "loading") {
    return <p className="text-xs text-kid-text-tertiary">Loading…</p>;
  }

  if (mode === "idle") {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-kid-text">Authenticator app</p>
            <p className="text-xs text-kid-text-tertiary mt-0.5">Not enabled.</p>
          </div>
          <button
            onClick={handleEnable}
            disabled={isPending}
            className="px-3 py-1.5 rounded-full bg-kid-surface-sunken text-kid-text text-xs font-semibold hover:bg-kid-surface-sunken/70 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Enable
          </button>
        </div>
        {success && <p className="text-xs text-brand-400">{success}</p>}
        {error && (
          <p role="alert" className="text-xs text-error">{error}</p>
        )}
      </div>
    );
  }

  if (mode === "enrolling") {
    return (
      <form onSubmit={handleVerify} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-kid-text">Scan with your authenticator app</h3>
        {qrCode && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrCodeToDataUri(qrCode)}
            alt="QR code for authenticator app setup"
            width={160}
            height={160}
            className="rounded-lg bg-white p-2 self-start"
          />
        )}
        {secret && (
          <p className="text-xs text-kid-text-tertiary">
            Can&apos;t scan? Enter this code manually:{" "}
            <span className="font-mono text-kid-text tracking-wider">{secret}</span>
          </p>
        )}
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
          className={inputClass}
        />
        {error && (
          <p role="alert" className="text-xs text-error">{error}</p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isPending || code.length < 6}
            className="px-4 py-2 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Confirm
          </button>
          <button
            type="button"
            onClick={handleCancelEnrollment}
            className="px-4 py-2 rounded-full bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  if (mode === "removing") {
    return (
      <form onSubmit={handleRemove} className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-kid-text">Remove authenticator app</h3>
        <p className="text-xs text-kid-text-tertiary">
          Enter a fresh code to confirm. You won&apos;t need a code to sign in after this.
        </p>
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
          className={inputClass}
        />
        {error && (
          <p role="alert" className="text-xs text-error">{error}</p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isPending || code.length < 6}
            className="px-4 py-2 rounded-full bg-error text-white text-sm font-bold hover:bg-error/80 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Remove
          </button>
          <button
            type="button"
            onClick={resetToIdle}
            className="px-4 py-2 rounded-full bg-kid-surface-sunken text-kid-text-tertiary hover:text-kid-text text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  // mode === "enrolled"
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-kid-text">Authenticator app</p>
          <p className="text-xs text-kid-text-tertiary mt-0.5">
            Enabled {factor && `on ${new Date(factor.created_at).toLocaleDateString()}`}.
          </p>
        </div>
        <button
          onClick={() => {
            setError(null);
            setCode("");
            setMode("removing");
          }}
          className="px-3 py-1.5 rounded-full text-error bg-error/14 hover:bg-error/20 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Remove
        </button>
      </div>
      {success && <p className="text-xs text-brand-400">{success}</p>}
    </div>
  );
}

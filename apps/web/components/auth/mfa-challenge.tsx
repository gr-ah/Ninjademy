"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { signOut } from "@/app/(app)/actions";

interface Props {
  next: string;
}

export function MfaChallenge({ next }: Props) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data, error: err } = await supabase.auth.mfa.listFactors();
      if (cancelled) return;
      if (err || !data?.totp[0]) {
        setError(err?.message ?? "No authenticator app found for this account.");
        setLoading(false);
        return;
      }
      setFactorId(data.totp[0].id);
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setError(null);
    setIsPending(true);

    const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeErr || !challenge) {
      setIsPending(false);
      setError(challengeErr?.message ?? "Could not verify code.");
      return;
    }

    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code,
    });
    if (verifyErr) {
      setIsPending(false);
      setError(verifyErr.message ?? "Incorrect code — try again.");
      return;
    }

    // Full navigation, not client-side routing — the session cookie now
    // carries a refreshed aal2 token, and middleware needs a real request to
    // see it before it'll stop redirecting here.
    window.location.assign(next);
  }

  const inputClass =
    "w-full px-3 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50 text-center tracking-[0.4em]";

  if (loading) {
    return <p className="text-sm text-fg-muted">Loading…</p>;
  }

  return (
    <div className="w-full flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-2">
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          disabled={!factorId || isPending}
          required
          className={inputClass}
        />
        {error && (
          <p role="alert" className="text-xs text-error">{error}</p>
        )}
        <button
          type="submit"
          disabled={!factorId || isPending || code.length < 6}
          className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Verify
        </button>
      </form>
      <form action={signOut}>
        <button
          type="submit"
          className="text-xs text-fg-faint underline hover:text-fg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        >
          Sign out instead
        </button>
      </form>
    </div>
  );
}

"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase-browser";

type Status = "idle" | "loading" | "success" | "error";

export function EmailSignIn({ next }: { next?: string | undefined } = {}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatus("loading");
    try {
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (next) callbackUrl.searchParams.set("next", next);
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: callbackUrl.toString(),
        },
      });
      if (error) {
        setErrorMessage(error.message);
        setStatus("error");
      } else {
        setStatus("success");
      }
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <div className="flex flex-col gap-1 w-full">
        <p className="text-sm text-fg-muted">
          Check your inbox — we sent a link to{" "}
          <span className="text-brand-400">{email}</span>.
        </p>
        <p className="text-xs text-fg-faint">The link expires in 1 hour.</p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="self-start text-xs text-fg-faint underline hover:text-fg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm mt-1"
        >
          Wrong email? Edit and resend
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full">
      <input
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={status === "loading"}
        className="w-full px-3 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {status === "loading" && <Spinner />}
        {status === "loading" ? "Sending…" : "Send link"}
      </button>
      {status === "error" && errorMessage && (
        <p role="alert" className="text-xs text-error">{errorMessage}</p>
      )}
    </form>
  );
}

function Spinner() {
  return (
    <svg aria-hidden="true" className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  );
}

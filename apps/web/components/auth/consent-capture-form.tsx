"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import { createPendingChildSignup } from "@/app/consent/actions";

const inputClass =
  "px-3 py-2.5 rounded-md bg-surface border border-border-strong text-sm text-fg placeholder:text-fg-faint focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50";

// Shown to an under-13 self-signup: collect a parent's email so they can approve.
// Birth month/year carry over from the age gate.
export function ConsentCaptureForm({ month, year }: { month: string; year: string }) {
  const [childName, setChildName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await createPendingChildSignup({ childName, month, year, parentEmail });
    if (!result.ok) {
      setLoading(false);
      setError(result.error ?? "Something went wrong.");
      return;
    }
    // The server removed this provisional account — clear the dead session.
    await createClient().auth.signOut();
    setSent(true);
  };

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-2">
        <p className="text-sm text-fg">We&apos;ve emailed your parent or guardian.</p>
        <p className="text-sm text-fg-muted">
          Ask them to open the email and approve your account. Once they do, they&apos;ll set
          up your login.
        </p>
        <Link href="/" className="text-sm text-brand-400 hover:text-brand-300">Back to home</Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <p className="text-sm text-fg-muted">
        You need a parent or guardian to set up your account. Enter their email and we&apos;ll
        ask them to approve.
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor="child-first-name" className="text-xs text-fg-muted">Your first name</label>
        <input
          id="child-first-name"
          required
          value={childName}
          onChange={(e) => setChildName(e.target.value)}
          disabled={loading}
          placeholder="Alex"
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="parent-email" className="text-xs text-fg-muted">Parent or guardian email</label>
        <input
          id="parent-email"
          type="email"
          required
          value={parentEmail}
          onChange={(e) => setParentEmail(e.target.value)}
          disabled={loading}
          placeholder="parent@example.com"
          className={inputClass}
        />
      </div>
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? "Sending…" : "Ask my parent"}
      </button>
    </form>
  );
}

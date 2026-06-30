"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";
import { approveConsent } from "@/app/consent/actions";

// Shown on /consent/[token]. A parent who is signed in as the contacted email can
// approve; otherwise they prove ownership of that email via a magic link.
export function ConsentApproval({
  token,
  parentEmail,
  childName,
  canApprove,
}: {
  token: string;
  parentEmail: string;
  childName: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);

  const handleApprove = async () => {
    setError(null);
    setLoading(true);
    const result = await approveConsent(token);
    if (!result.ok) {
      setLoading(false);
      setError(result.error ?? "Something went wrong.");
      return;
    }
    router.push(
      `/parent/children/new?name=${encodeURIComponent(childName)}&consent=${token}`
    );
  };

  const handleSendLink = async () => {
    setError(null);
    setLoading(true);
    const next = encodeURIComponent(`/consent/${token}`);
    const { error: otpError } = await createClient().auth.signInWithOtp({
      email: parentEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${next}`,
        shouldCreateUser: true,
      },
    });
    setLoading(false);
    if (otpError) {
      setError(otpError.message);
      return;
    }
    setLinkSent(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-semibold">Approve a Ninjademy account</h1>
        <p className="mt-1 text-sm text-fg-muted">
          <span className="text-fg">{childName}</span> asked to join Ninjademy. Because
          they&apos;re under 13, a parent or guardian must approve and set up their account.
        </p>
      </div>

      {canApprove ? (
        <>
          {error && <p role="alert" className="text-xs text-error">{error}</p>}
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading}
            className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Approving…" : "Approve & set up account"}
          </button>
        </>
      ) : linkSent ? (
        <p role="status" className="text-sm text-fg-muted">
          Check your inbox — we sent a link to{" "}
          <span className="text-brand-400">{parentEmail}</span>. Open it on this device to
          continue.
        </p>
      ) : (
        <>
          <p className="text-sm text-fg-muted">
            To approve, confirm you own <span className="text-fg">{parentEmail}</span>.
          </p>
          {error && <p role="alert" className="text-xs text-error">{error}</p>}
          <button
            type="button"
            onClick={handleSendLink}
            disabled={loading}
            className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Sending…" : "Email me a link"}
          </button>
        </>
      )}
    </div>
  );
}

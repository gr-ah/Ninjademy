"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";
import { acceptStaffInvite } from "@/app/(app)/educator/actions";

// Shown on /educator-invite/[token]. Mirrors components/auth/consent-approval.tsx's
// shape — a co-teacher who is signed in as the invited email can accept
// directly; otherwise they prove ownership of that email via a magic link.
export function EducatorInviteApproval({
  token,
  schoolName,
  staffRole,
  inviteEmail,
  canApprove,
}: {
  token: string;
  schoolName: string;
  staffRole: string;
  inviteEmail: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);

  const handleAccept = async () => {
    setError(null);
    setLoading(true);
    const result = await acceptStaffInvite(token);
    if (result.error) {
      setLoading(false);
      setError(result.error);
      return;
    }
    router.push("/educator/dashboard");
  };

  const handleSendLink = async () => {
    setError(null);
    setLoading(true);
    const next = encodeURIComponent(`/educator-invite/${token}`);
    const { error: otpError } = await createClient().auth.signInWithOtp({
      email: inviteEmail,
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
        <h1 className="text-lg font-semibold">Join {schoolName || "a school"}</h1>
        <p className="mt-1 text-sm text-fg-muted">
          You&apos;ve been invited to co-teach as a <span className="text-fg">{staffRole}</span>.
        </p>
      </div>

      {canApprove ? (
        <>
          {error && (
            <p role="alert" className="text-xs text-error">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={handleAccept}
            disabled={loading}
            className="px-4 py-2.5 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Joining…" : "Accept invite"}
          </button>
        </>
      ) : linkSent ? (
        <p role="status" className="text-sm text-fg-muted">
          Check your inbox — we sent a link to <span className="text-brand-400">{inviteEmail}</span>. Open it
          on this device to continue.
        </p>
      ) : (
        <>
          <p className="text-sm text-fg-muted">
            To accept, confirm you own <span className="text-fg">{inviteEmail}</span>.
          </p>
          {error && (
            <p role="alert" className="text-xs text-error">
              {error}
            </p>
          )}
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

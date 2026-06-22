"use client";

import { useEffect, useState } from "react";

const ERROR_MESSAGES: Record<string, string> = {
  otp_expired: "That link has expired. Request a new one below.",
  access_denied: "Sign-in link was denied or already used. Request a new one below.",
};

export function AuthErrorBanner() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const code = params.get("error_code");
    const description = params.get("error_description");
    if (code || description) {
      setMessage(
        ERROR_MESSAGES[code ?? ""] ??
          (description ? decodeURIComponent(description.replace(/\+/g, " ")) : "Sign-in failed. Please try again.")
      );
      // Clean the hash so a refresh doesn't re-show the error
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  if (!message) return null;

  return (
    <p className="text-xs text-error bg-error/10 border border-error/20 rounded-md px-3 py-2">
      {message}
    </p>
  );
}

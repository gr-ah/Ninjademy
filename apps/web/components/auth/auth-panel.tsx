"use client";

import { useState } from "react";
import { EmailSignIn } from "@/components/auth/email-sign-in";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { StudentAuth } from "@/components/auth/student-auth";

type Tab = "parent" | "student";

export function AuthPanel() {
  const [tab, setTab] = useState<Tab>("parent");

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Sign in as" className="flex gap-1 p-0.5 rounded-full border border-border bg-surface">
        {(["parent", "student"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              tab === t ? "bg-brand-400 text-neutral-950" : "text-fg-muted hover:text-fg"
            }`}
          >
            {t === "parent" ? "Parent" : "Student"}
          </button>
        ))}
      </div>

      {tab === "parent" ? (
        <>
          <EmailSignIn />
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-[var(--kid-border)]" />
            <span className="text-xs text-[var(--color-kid-text-tertiary)]">or</span>
            <div className="flex-1 h-px bg-[var(--kid-border)]" />
          </div>
          <OAuthButtons />
          <p className="text-xs text-[var(--color-kid-text-tertiary)] mt-1">
            No account? We&apos;ll create one when you click the link.
          </p>
        </>
      ) : (
        <StudentAuth />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";

export function CopyField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-fg-muted">{label}</span>
      <div className="flex items-center gap-2">
        <code className="px-3 py-1.5 rounded-md bg-surface border border-border-strong text-sm text-fg">
          {value}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2 py-1.5 rounded-md border border-border-strong text-xs text-fg-muted hover:bg-surface-raised transition-colors"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {hint && <p className="text-[11px] text-fg-faint">{hint}</p>}
    </div>
  );
}

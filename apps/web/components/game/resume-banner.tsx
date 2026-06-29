"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { abandonSession } from "@/app/(app)/actions";
import type { Subject } from "@ninjademy/types";

interface OpenSession {
  id: string;
  subject: Subject;
  started_at: string;
}

export function ResumeBanner({ sessions }: { sessions: OpenSession[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<Set<string>>(new Set());

  if (!sessions.length) return null;

  const abandon = async (id: string) => {
    setPending((prev) => new Set(prev).add(id));
    await abandonSession(id);
    router.refresh();
    setPending((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-1.5 mb-4">
      {sessions.map((s) => (
        <div
          key={s.id}
          className="flex items-center justify-between rounded-md border border-border-strong bg-surface px-4 py-2.5 text-sm"
        >
          <span className="text-fg-muted capitalize">
            Unfinished <span className="text-brand-400">{s.subject}</span> session
          </span>
          <div className="flex gap-3">
            <Link
              href={`/play/${s.subject}`}
              className="text-brand-400 hover:text-brand-300 transition-colors text-xs font-medium rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Continue
            </Link>
            <button
              disabled={pending.has(s.id)}
              onClick={() => abandon(s.id)}
              className="text-fg-faint hover:text-fg-muted transition-colors text-xs disabled:opacity-50 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Start Fresh
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

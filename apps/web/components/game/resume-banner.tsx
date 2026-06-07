"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { abandonSession } from "@/app/(app)/actions";
import type { Subject } from "@kol/types";

interface OpenSession {
  id: string;
  subject: Subject;
  started_at: string;
}

export function ResumeBanner({ sessions }: { sessions: OpenSession[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!sessions.length) return null;

  return (
    <div className="flex flex-col gap-1.5 mb-4">
      {sessions.map((s) => (
        <div
          key={s.id}
          className="flex items-center justify-between rounded-md border border-neutral-700 bg-neutral-900 px-4 py-2.5 text-sm"
        >
          <span className="text-neutral-300 capitalize">
            Unfinished <span className="text-brand-400">{s.subject}</span> session
          </span>
          <div className="flex gap-3">
            <Link
              href={`/play/${s.subject}`}
              className="text-brand-400 hover:text-brand-300 transition-colors text-xs font-medium"
            >
              Continue
            </Link>
            <button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await abandonSession(s.id);
                  router.refresh();
                })
              }
              className="text-neutral-500 hover:text-neutral-300 transition-colors text-xs disabled:opacity-50"
            >
              Start Fresh
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

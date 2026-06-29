import Link from "next/link";
import type { SessionSummary } from "@ninjademy/types";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface Props {
  sessions: SessionSummary[];
  page: number;
  hasMore: boolean;
  childId: string;
}

export function SessionHistoryTable({ sessions, page, hasMore, childId }: Props) {
  if (!sessions.length) {
    return (
      <p className="text-sm text-fg-faint">No completed sessions in the last 30 days.</p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-fg-faint border-b border-border">
              <th className="text-left pb-2 font-normal">Subject</th>
              <th className="text-left pb-2 font-normal">Date</th>
              <th className="text-right pb-2 font-normal">Duration</th>
              <th className="text-right pb-2 font-normal">Questions</th>
              <th className="text-right pb-2 font-normal">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className="border-b border-border">
                <td className="py-2 capitalize text-fg-muted">{s.subject}</td>
                <td className="py-2 text-fg-faint">{formatDate(s.startedAt)}</td>
                <td className="py-2 text-right text-fg-faint">{formatDuration(s.durationSeconds)}</td>
                <td className="py-2 text-right text-fg-faint">{s.questionCount}</td>
                <td className="py-2 text-right">
                  <span className={s.accuracy >= 0.7 ? "text-brand-400" : s.accuracy >= 0.5 ? "text-accent" : "text-error"}>
                    {Math.round(s.accuracy * 100)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-3 text-xs text-fg-faint">
        {page > 1 && (
          <Link
            href={`?childId=${childId}&page=${page - 1}`}
            className="hover:text-fg-muted transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            ← Prev
          </Link>
        )}
        {hasMore && (
          <Link
            href={`?childId=${childId}&page=${page + 1}`}
            className="hover:text-fg-muted transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Next →
          </Link>
        )}
      </div>
    </div>
  );
}

import Link from "next/link";
import type { SessionSummary, SubjectLevelReset } from "@ninjademy/types";
import { mergeActivityFeed, type ActivityEntry } from "@/lib/activity-feed";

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
  resets?: SubjectLevelReset[];
  page: number;
  hasMore: boolean;
  childId: string;
  // Appended verbatim to the pagination hrefs (e.g. "&classId=abc") — the
  // educator dashboard needs to preserve a classId query param across pages
  // that this component's own href pattern would otherwise drop, since it
  // fully replaces the query string rather than merging into it.
  extraQuery?: string;
}

function renderRow(entry: ActivityEntry) {
  if (entry.type === "session") {
    const s = entry.data;
    return (
      <tr key={`session-${s.id}`} className="border-b border-[color:var(--kid-border)]">
        <td className="py-2 capitalize text-kid-text-secondary">{s.subject}</td>
        <td className="py-2 text-kid-text-tertiary">{formatDate(s.startedAt)}</td>
        <td className="py-2 text-right text-kid-text-tertiary">{formatDuration(s.durationSeconds)}</td>
        <td className="py-2 text-right text-kid-text-tertiary">{s.questionCount}</td>
        <td className="py-2 text-right">
          <span className={s.accuracy >= 0.7 ? "text-brand-400" : s.accuracy >= 0.5 ? "text-accent" : "text-error"}>
            {Math.round(s.accuracy * 100)}%
          </span>
        </td>
      </tr>
    );
  }

  const r = entry.data;
  return (
    <tr key={`reset-${r.id}`} className="border-b border-[color:var(--kid-border)]">
      <td className="py-2 text-kid-text-tertiary" colSpan={5}>
        <span className="capitalize">{r.subject}</span> reset: level {r.previousLevel} → {r.targetLevel}{" "}
        <span className="text-kid-text-tertiary/70">· {formatDate(r.resetAt)}</span>
      </td>
    </tr>
  );
}

export function SessionHistoryTable({ sessions, resets = [], page, hasMore, childId, extraQuery = "" }: Props) {
  if (!sessions.length) {
    return (
      <p className="text-sm text-kid-text-tertiary">No completed sessions in the last 30 days.</p>
    );
  }

  const entries: ActivityEntry[] =
    resets.length > 0
      ? mergeActivityFeed(sessions, resets)
      : sessions.map((s) => ({ type: "session", timestamp: s.startedAt, data: s }));

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto overflow-y-auto max-h-[23rem]">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-kid-text-tertiary border-b border-[color:var(--kid-border)]">
              <th
                className="text-left pb-2 font-normal sticky top-0 z-10"
                style={{ background: "var(--color-kid-surface)" }}
              >
                Subject
              </th>
              <th
                className="text-left pb-2 font-normal sticky top-0 z-10"
                style={{ background: "var(--color-kid-surface)" }}
              >
                Date
              </th>
              <th
                className="text-right pb-2 font-normal sticky top-0 z-10"
                style={{ background: "var(--color-kid-surface)" }}
              >
                Duration
              </th>
              <th
                className="text-right pb-2 font-normal sticky top-0 z-10"
                style={{ background: "var(--color-kid-surface)" }}
              >
                Questions
              </th>
              <th
                className="text-right pb-2 font-normal sticky top-0 z-10"
                style={{ background: "var(--color-kid-surface)" }}
              >
                Accuracy
              </th>
            </tr>
          </thead>
          <tbody>{entries.map(renderRow)}</tbody>
        </table>
      </div>
      <div className="flex gap-3 text-xs text-kid-text-tertiary">
        {page > 1 && (
          <Link
            href={`?childId=${childId}&page=${page - 1}${extraQuery}`}
            className="hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            ← Prev
          </Link>
        )}
        {hasMore && (
          <Link
            href={`?childId=${childId}&page=${page + 1}${extraQuery}`}
            className="hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Next →
          </Link>
        )}
      </div>
    </div>
  );
}

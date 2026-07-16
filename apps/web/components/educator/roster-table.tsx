import Link from "next/link";
import type { StudentRosterRow } from "@ninjademy/types";

export function RosterTable({ classId, roster }: { classId: string; roster: StudentRosterRow[] }) {
  if (roster.length === 0) {
    return <p className="text-sm text-kid-text-tertiary">No students yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-kid-text-tertiary border-b" style={{ borderColor: "var(--kid-border)" }}>
            <th className="text-left pb-2 font-normal">Student</th>
            <th className="text-left pb-2 font-normal">Username</th>
            <th className="text-left pb-2 font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {roster.map((s) => (
            <tr key={s.id} className="border-b last:border-0" style={{ borderColor: "var(--kid-border)" }}>
              <td className="py-2.5 pr-3">
                <Link
                  href={`/educator/students/${s.id}?classId=${classId}`}
                  className="text-kid-text hover:text-brand-400 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  {s.name}
                </Link>
              </td>
              <td className="py-2.5 pr-3 text-kid-text-tertiary font-mono text-xs">{s.username ?? "—"}</td>
              <td className="py-2.5 text-xs">
                {s.paused ? (
                  <span className="text-error">Paused</span>
                ) : (
                  <span className="text-brand-400">Active</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

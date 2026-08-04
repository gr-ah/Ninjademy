import type { AssignmentTargetSummary } from "@ninjademy/types";

interface AssignmentTargetsProgressProps {
  targets: AssignmentTargetSummary[];
  questionCount: number;
}

export function AssignmentTargetsProgress({ targets, questionCount }: AssignmentTargetsProgressProps) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-kid-text-tertiary uppercase tracking-widest">
          <th className="py-2">Student</th>
          <th className="py-2">Answered</th>
          <th className="py-2">Correct</th>
        </tr>
      </thead>
      <tbody>
        {targets.map((t) => (
          <tr key={t.studentId} className="border-t border-kid-border">
            <td className="py-2 text-kid-text">{t.studentName}</td>
            <td className="py-2 text-kid-text-secondary">
              {t.answeredCount} / {questionCount}
            </td>
            <td className="py-2 text-kid-text-secondary">{t.correctCount}</td>
          </tr>
        ))}
        {targets.length === 0 && (
          <tr>
            <td colSpan={3} className="py-2 text-kid-text-tertiary">
              No students targeted.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

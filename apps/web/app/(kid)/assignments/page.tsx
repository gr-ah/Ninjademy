import { redirect } from "next/navigation";
import Link from "next/link";
import { resolveGameplayUser } from "@/lib/delegate-server";
import { listApprovedAssignmentsForStudent, type StudentAssignmentSummary } from "@/lib/queries/assignments";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function AssignmentRow({ assignment, statusLabel }: { assignment: StudentAssignmentSummary; statusLabel: string }) {
  return (
    <Link
      href={`/assignments/${assignment.id}`}
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "14px 16px",
        background: "var(--color-kid-surface)",
        border: "1px solid var(--kid-border-strong)",
        borderRadius: "var(--kid-radius-card)",
        textDecoration: "none",
      }}
    >
      <div>
        <p style={{ fontWeight: 800, fontSize: 14, color: "var(--color-kid-text)", marginBottom: 2 }}>
          {SUBJECT_CONFIG[assignment.subject].label} — {assignment.gradeLabel}
        </p>
        <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
          {statusLabel} · Created {formatCreatedAt(assignment.createdAt)}
        </p>
      </div>
      <span style={{ fontSize: 20, color: "var(--color-brand-400)" }}>›</span>
    </Link>
  );
}

export default async function KidAssignmentsPage() {
  const gameplay = await resolveGameplayUser();
  if (!gameplay) redirect("/");
  const { userId, supabase } = gameplay;

  const assignments = await listApprovedAssignmentsForStudent(supabase, userId);
  const toDo = assignments.filter((a) => a.answeredCount < a.questionCount);
  const completed = assignments.filter((a) => a.answeredCount >= a.questionCount);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
      <Link
        href="/dashboard"
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-sm"
        style={{
          display: "inline-block",
          fontSize: 12,
          fontWeight: 700,
          color: "var(--color-brand-400)",
          textDecoration: "none",
          marginBottom: 12,
        }}
      >
        ‹ Dashboard
      </Link>
      <p style={{ fontFamily: "var(--font-kid)", fontSize: 19, fontWeight: 800, marginBottom: 16 }}>Assignments</p>

      {assignments.length === 0 && (
        <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)" }}>Nothing assigned yet.</p>
      )}

      {toDo.length > 0 && (
        <div style={{ marginBottom: completed.length > 0 ? 24 : 0 }}>
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: "var(--color-kid-text-tertiary)",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            To do
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {toDo.map((a) => (
              <AssignmentRow key={a.id} assignment={a} statusLabel={`${a.answeredCount} / ${a.questionCount} answered`} />
            ))}
          </div>
        </div>
      )}

      {completed.length > 0 && (
        <div>
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: "var(--color-kid-text-tertiary)",
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            Completed
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {completed.map((a) => (
              <AssignmentRow key={a.id} assignment={a} statusLabel="Completed" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

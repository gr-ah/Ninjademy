import { redirect } from "next/navigation";
import Link from "next/link";
import { resolveGameplayUser } from "@/lib/delegate-server";
import { listApprovedAssignmentsForStudent } from "@/lib/queries/assignments";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

export default async function KidAssignmentsPage() {
  const gameplay = await resolveGameplayUser();
  if (!gameplay) redirect("/");
  const { userId, supabase } = gameplay;

  const assignments = await listApprovedAssignmentsForStudent(supabase, userId);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
      <p style={{ fontFamily: "var(--font-kid)", fontSize: 19, fontWeight: 800, marginBottom: 16 }}>Assignments</p>

      {assignments.length === 0 && (
        <p style={{ fontSize: 13, color: "var(--color-kid-text-secondary)" }}>Nothing assigned yet.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {assignments.map((a) => {
          const done = a.answeredCount >= a.questionCount;
          return (
            <Link
              key={a.id}
              href={`/assignments/${a.id}`}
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
                  {SUBJECT_CONFIG[a.subject].label} — {a.gradeLabel}
                </p>
                <p style={{ fontSize: 12, color: "var(--color-kid-text-secondary)" }}>
                  {done ? "Completed" : `${a.answeredCount} / ${a.questionCount} answered`}
                </p>
              </div>
              <span style={{ fontSize: 20, color: "var(--color-brand-400)" }}>›</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

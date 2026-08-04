import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  getAssignmentById,
  getAssignmentReviewQuestions,
  getAssignmentTargetsWithProgress,
} from "@/lib/queries/assignments";
import { AssignmentReviewList } from "@/components/assignments/assignment-review-list";
import { AssignmentTargetsProgress } from "@/components/assignments/assignment-targets-progress";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

export default async function EducatorAssignmentDetailPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const assignment = await getAssignmentById(supabase, assignmentId);
  if (!assignment || assignment.created_by !== profile.id) notFound();

  const isDraft = assignment.status === "draft";
  const [questions, targets, { count: questionCount }] = await Promise.all([
    isDraft ? getAssignmentReviewQuestions(supabase, assignmentId) : Promise.resolve([]),
    getAssignmentTargetsWithProgress(supabase, assignmentId),
    supabase.from("assignment_questions").select("id", { count: "exact", head: true }).eq("assignment_id", assignmentId),
  ]);

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/educator/assignments"
          className="text-xs text-kid-text-tertiary hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          ← Back to assignments
        </Link>
        <h1 className="text-base font-semibold text-kid-text mt-1">
          {SUBJECT_CONFIG[assignment.subject].label} — {assignment.topic}
        </h1>
        <p className="text-xs text-kid-text-tertiary">{assignment.grade_label}</p>
      </div>

      {isDraft ? (
        <section style={card}>
          <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Review questions</h2>
          <AssignmentReviewList
            assignmentId={assignmentId}
            questions={questions}
            targetCount={targets.length}
            listHref="/educator/assignments"
          />
        </section>
      ) : (
        <section style={card}>
          <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Student progress</h2>
          <AssignmentTargetsProgress targets={targets} questionCount={questionCount ?? 0} />
        </section>
      )}
    </div>
  );
}

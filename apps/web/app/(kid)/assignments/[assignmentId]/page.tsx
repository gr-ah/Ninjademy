import { redirect, notFound } from "next/navigation";
import { resolveGameplayUser } from "@/lib/delegate-server";
import { getAssignmentById, getAssignmentQuestionsForStudent } from "@/lib/queries/assignments";
import { AssignmentPlayer } from "@/components/kid/assignment-player";

export default async function KidAssignmentPlayPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const { assignmentId } = await params;
  const gameplay = await resolveGameplayUser();
  if (!gameplay) redirect("/");
  const { userId, supabase } = gameplay;

  const assignment = await getAssignmentById(supabase, assignmentId);
  if (!assignment || assignment.status !== "approved") notFound();

  const { data: targetRow } = await supabase
    .from("assignment_targets")
    .select("id")
    .eq("assignment_id", assignmentId)
    .eq("student_id", userId)
    .single();
  if (!targetRow) notFound();

  const { questions, totalQuestionCount, priorCorrectCount } = await getAssignmentQuestionsForStudent(
    supabase,
    assignmentId,
    userId
  );

  return (
    <AssignmentPlayer
      assignmentId={assignmentId}
      questions={questions}
      totalQuestionCount={totalQuestionCount}
      initialCorrectCount={priorCorrectCount}
    />
  );
}

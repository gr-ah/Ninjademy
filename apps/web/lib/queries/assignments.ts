import type { SupabaseClient } from "@supabase/supabase-js";
import type { Assignment, AssignmentStatus, AssignmentTargetSummary, AssignmentTargetType, QuestionType, Subject } from "@ninjademy/types";
import type { ClientQuestion } from "@/lib/questions";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type AssignmentRow = {
  id: string;
  created_by: string;
  subject: Subject;
  topic: string;
  grade_label: string;
  status: AssignmentStatus;
  target_type: AssignmentTargetType | null;
  created_at: string;
  approved_at: string | null;
};

const ASSIGNMENT_COLUMNS = "id, created_by, subject, topic, grade_label, status, target_type, created_at, approved_at";

// Full-detail row (including answer/explanation) — only ever returned by
// get_assignment_review_questions, which is itself gated to the creator.
export type AssignmentReviewQuestion = {
  id: string;
  position: number;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  answer: string;
  explanation: string | null;
};

// Lightweight per-assignment progress shown to the student who's doing it —
// deliberately not the creator-facing Assignment type (that one aggregates
// across every targeted student; a student only ever needs their own count).
export type StudentAssignmentSummary = {
  id: string;
  subject: Subject;
  topic: string;
  gradeLabel: string;
  questionCount: number;
  answeredCount: number;
  createdAt: string;
};

async function getAssignmentStats(
  supabase: DBClient,
  assignmentId: string
): Promise<{ questionCount: number; targetCount: number; answeredCount: number; correctCount: number }> {
  const [{ count: questionCount }, { count: targetCount }, { data: questionRows }] = await Promise.all([
    supabase.from("assignment_questions").select("id", { count: "exact", head: true }).eq("assignment_id", assignmentId),
    supabase.from("assignment_targets").select("id", { count: "exact", head: true }).eq("assignment_id", assignmentId),
    supabase.from("assignment_questions").select("id").eq("assignment_id", assignmentId),
  ]);

  const questionIds = ((questionRows ?? []) as { id: string }[]).map((q) => q.id);
  if (!questionIds.length) {
    return { questionCount: questionCount ?? 0, targetCount: targetCount ?? 0, answeredCount: 0, correctCount: 0 };
  }

  const { data: answerRows } = await supabase
    .from("assignment_answers")
    .select("is_correct")
    .in("assignment_question_id", questionIds)
    .not("answered_at", "is", null);
  const answers = (answerRows ?? []) as { is_correct: boolean | null }[];

  return {
    questionCount: questionCount ?? 0,
    targetCount: targetCount ?? 0,
    answeredCount: answers.length,
    correctCount: answers.filter((a) => a.is_correct).length,
  };
}

function toAssignment(
  row: AssignmentRow,
  stats: { questionCount: number; targetCount: number; answeredCount: number; correctCount: number }
): Assignment {
  return {
    id: row.id,
    createdBy: row.created_by,
    subject: row.subject,
    topic: row.topic,
    gradeLabel: row.grade_label,
    status: row.status,
    targetType: row.target_type,
    questionCount: stats.questionCount,
    targetCount: stats.targetCount,
    answeredCount: stats.answeredCount,
    correctCount: stats.correctCount,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
  };
}

export async function listAssignmentsForCreator(supabase: DBClient, creatorId: string): Promise<Assignment[]> {
  const { data: rows } = await supabase
    .from("assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("created_by", creatorId)
    .order("created_at", { ascending: false });
  const assignments = (rows ?? []) as AssignmentRow[];
  return Promise.all(
    assignments.map(async (row) => toAssignment(row, await getAssignmentStats(supabase, row.id)))
  );
}

// Raw row for ownership/status checks in actions and the review page header
// — no aggregate stats, since callers there either don't need them or fetch
// them separately (getAssignmentTargetsWithProgress).
export async function getAssignmentById(supabase: DBClient, assignmentId: string): Promise<AssignmentRow | null> {
  const { data } = await supabase.from("assignments").select(ASSIGNMENT_COLUMNS).eq("id", assignmentId).single();
  return (data as AssignmentRow | null) ?? null;
}

// Full-detail questions (including answer/explanation) for the creator's
// draft review UI — wraps get_assignment_review_questions, which itself
// re-checks created_by = auth.uid() server-side regardless of what this
// call site passes.
export async function getAssignmentReviewQuestions(
  supabase: DBClient,
  assignmentId: string
): Promise<AssignmentReviewQuestion[]> {
  const { data } = (await supabase.rpc("get_assignment_review_questions", { p_assignment_id: assignmentId })) as {
    data: AssignmentReviewQuestion[] | null;
  };
  return data ?? [];
}

type TargetRow = { student_id: string; users: { name: string | null } | null };

export async function getAssignmentTargetsWithProgress(
  supabase: DBClient,
  assignmentId: string
): Promise<AssignmentTargetSummary[]> {
  const { data: targetRows } = await supabase
    .from("assignment_targets")
    .select("student_id, users:student_id(name)")
    .eq("assignment_id", assignmentId);
  const targets = (targetRows ?? []) as unknown as TargetRow[];
  if (!targets.length) return [];

  const { data: questionRows } = await supabase
    .from("assignment_questions")
    .select("id")
    .eq("assignment_id", assignmentId);
  const questionIds = ((questionRows ?? []) as { id: string }[]).map((q) => q.id);

  const progressByStudent = new Map<string, { answered: number; correct: number }>();
  if (questionIds.length) {
    const { data: answerRows } = await supabase
      .from("assignment_answers")
      .select("student_id, is_correct")
      .in("assignment_question_id", questionIds)
      .not("answered_at", "is", null);
    for (const row of (answerRows ?? []) as { student_id: string; is_correct: boolean | null }[]) {
      const entry = progressByStudent.get(row.student_id) ?? { answered: 0, correct: 0 };
      entry.answered += 1;
      if (row.is_correct) entry.correct += 1;
      progressByStudent.set(row.student_id, entry);
    }
  }

  return targets.map((t) => ({
    studentId: t.student_id,
    studentName: t.users?.name ?? "",
    answeredCount: progressByStudent.get(t.student_id)?.answered ?? 0,
    correctCount: progressByStudent.get(t.student_id)?.correct ?? 0,
  }));
}

// Every approved assignment this student is targeted by, with their own
// answered count — used for the kid dashboard banner and assignment list.
export async function listApprovedAssignmentsForStudent(
  supabase: DBClient,
  studentId: string
): Promise<StudentAssignmentSummary[]> {
  const { data: targetRows } = await supabase
    .from("assignment_targets")
    .select("assignments!inner(id, subject, topic, grade_label, status, created_at)")
    .eq("student_id", studentId)
    .eq("assignments.status", "approved");
  type Row = { assignments: { id: string; subject: Subject; topic: string; grade_label: string; created_at: string } };
  const rows = ((targetRows ?? []) as unknown as Row[]).map((r) => r.assignments);
  rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  if (!rows.length) return [];

  const assignmentIds = rows.map((r) => r.id);
  const { data: questionRows } = await supabase
    .from("assignment_questions")
    .select("id, assignment_id")
    .in("assignment_id", assignmentIds);
  const questions = (questionRows ?? []) as { id: string; assignment_id: string }[];
  const questionIdsByAssignment = new Map<string, string[]>();
  for (const q of questions) {
    const list = questionIdsByAssignment.get(q.assignment_id) ?? [];
    list.push(q.id);
    questionIdsByAssignment.set(q.assignment_id, list);
  }

  const allQuestionIds = questions.map((q) => q.id);
  const answeredByQuestion = new Set<string>();
  if (allQuestionIds.length) {
    const { data: answerRows } = await supabase
      .from("assignment_answers")
      .select("assignment_question_id")
      .eq("student_id", studentId)
      .in("assignment_question_id", allQuestionIds)
      .not("answered_at", "is", null);
    for (const row of (answerRows ?? []) as { assignment_question_id: string }[]) {
      answeredByQuestion.add(row.assignment_question_id);
    }
  }

  return rows.map((r) => {
    const questionIds = questionIdsByAssignment.get(r.id) ?? [];
    return {
      id: r.id,
      subject: r.subject,
      topic: r.topic,
      gradeLabel: r.grade_label,
      questionCount: questionIds.length,
      answeredCount: questionIds.filter((id) => answeredByQuestion.has(id)).length,
      createdAt: r.created_at,
    };
  });
}

export type StudentAssignmentQuestions = {
  // Unanswered only, in position order — mirrors getUnansweredSessionQuestions
  // so re-entering an assignment resumes instead of replaying answered ones.
  questions: ClientQuestion[];
  totalQuestionCount: number;
  priorCorrectCount: number;
};

// Safe-column question read for the student play view — never selects
// answer/explanation (not grantable to authenticated at all; see 079's
// column grant). Caller must have already verified the student is a target
// of an approved assignment.
export async function getAssignmentQuestionsForStudent(
  supabase: DBClient,
  assignmentId: string,
  studentId: string
): Promise<StudentAssignmentQuestions> {
  const { data } = await supabase
    .from("assignment_questions")
    .select("id, type, prompt, options")
    .eq("assignment_id", assignmentId)
    .order("position", { ascending: true });
  const allQuestions = (data ?? []) as ClientQuestion[];
  if (!allQuestions.length) {
    return { questions: [], totalQuestionCount: 0, priorCorrectCount: 0 };
  }

  const questionIds = allQuestions.map((q) => q.id);
  const { data: answerRows } = await supabase
    .from("assignment_answers")
    .select("assignment_question_id, is_correct")
    .eq("student_id", studentId)
    .in("assignment_question_id", questionIds)
    .not("answered_at", "is", null);
  const answers = (answerRows ?? []) as { assignment_question_id: string; is_correct: boolean | null }[];
  const answeredIds = new Set(answers.map((a) => a.assignment_question_id));

  return {
    questions: allQuestions.filter((q) => !answeredIds.has(q.id)),
    totalQuestionCount: allQuestions.length,
    priorCorrectCount: answers.filter((a) => a.is_correct).length,
  };
}

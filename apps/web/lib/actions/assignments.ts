"use server";

import { revalidatePath } from "next/cache";
import type { AssignmentTargetInput, Subject } from "@ninjademy/types";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { verifyClassOwnership, verifyStudentAccess, getRosterForClass } from "@/lib/queries/schools";
import { verifyChildOwnership, getChildren, getEntitlement } from "@/lib/queries/users";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { getBeltDifficulty } from "@/lib/belts";
import { hasProAccess } from "@/lib/entitlements";
import { generateAssignmentQuestions } from "@/lib/ai-assignments";
import { getAssignmentById } from "@/lib/queries/assignments";
import { SUBJECTS } from "@/lib/subject-config";

const SCHOOL_DISABLED_ERROR = "Your school's access has been disabled. Contact Ninjademy support for help.";
const MAX_TOPIC_LENGTH = 200;
const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 10;

interface GenerateAssignmentInput {
  subject: Subject;
  topic: string;
  questionCount?: number;
  target: AssignmentTargetInput;
}

function beltDifficultyToGradeLabel(beltDifficulty: number): string {
  // Mirrors generateRemedialQuestions's (lib/ai-questions.ts) gradeLabel logic.
  return beltDifficulty === 1 ? "Kindergarten" : `Grade ${beltDifficulty - 1}`;
}

async function resolveTargetStudentIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  role: string,
  target: AssignmentTargetInput
): Promise<{ studentIds: string[]; error: string | null }> {
  switch (target.type) {
    case "class": {
      if (role !== "educator") return { studentIds: [], error: "Only educators can target a class" };
      const owns = await verifyClassOwnership(supabase, target.classId, userId);
      if (!owns) return { studentIds: [], error: "Not your class" };
      const roster = await getRosterForClass(supabase, target.classId);
      if (!roster.length) return { studentIds: [], error: "That class has no students yet" };
      return { studentIds: roster.map((s) => s.id), error: null };
    }
    case "students": {
      if (role !== "educator") return { studentIds: [], error: "Only educators can target specific students" };
      const ids = [...new Set(target.studentIds)];
      if (!ids.length) return { studentIds: [], error: "Select at least one student" };
      for (const id of ids) {
        if (!(await verifyStudentAccess(supabase, id, userId))) return { studentIds: [], error: "Not your student" };
      }
      return { studentIds: ids, error: null };
    }
    case "student": {
      if (role === "educator") {
        if (!(await verifyStudentAccess(supabase, target.studentId, userId))) {
          return { studentIds: [], error: "Not your student" };
        }
      } else if (!(await verifyChildOwnership(supabase, target.studentId, userId))) {
        return { studentIds: [], error: "Not your child" };
      }
      return { studentIds: [target.studentId], error: null };
    }
    case "child": {
      if (role !== "parent") return { studentIds: [], error: "Only parents can target a child" };
      if (!(await verifyChildOwnership(supabase, target.childId, userId))) {
        return { studentIds: [], error: "Not your child" };
      }
      return { studentIds: [target.childId], error: null };
    }
    case "allChildren": {
      if (role !== "parent") return { studentIds: [], error: "Only parents can target all children" };
      const children = await getChildren(supabase, userId);
      if (!children.length) return { studentIds: [], error: "You have no children to assign to" };
      return { studentIds: children.map((c) => c.id), error: null };
    }
    default:
      return { studentIds: [], error: "Invalid target" };
  }
}

// Class's own grade (set by the teacher, e.g. "3") when targeting a whole
// class — matches how a teacher already thinks about their class. For every
// other target shape (individual students, possibly spanning grades),
// falls back to the average of the targeted students' current levels in
// this subject.
async function resolveGradeLabel(
  supabase: Awaited<ReturnType<typeof createClient>>,
  subject: Subject,
  target: AssignmentTargetInput,
  studentIds: string[]
): Promise<string> {
  if (target.type === "class") {
    const { data } = await supabase.from("classes").select("grade").eq("id", target.classId).single();
    const grade = (data as { grade: string | null } | null)?.grade;
    if (grade) return grade;
  }

  const levels = await Promise.all(studentIds.map((id) => getSubjectLevel(supabase, id, subject)));
  const levelValues = levels.map((l) => l?.level ?? 1);
  const avgLevel = Math.round(levelValues.reduce((sum, l) => sum + l, 0) / levelValues.length);
  return beltDifficultyToGradeLabel(getBeltDifficulty(avgLevel));
}

export async function generateAssignment(
  input: GenerateAssignmentInput
): Promise<{ assignmentId: string | null; error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { assignmentId: null, error: "Unauthorized" };
  if (profile.role !== "educator" && profile.role !== "parent") {
    return { assignmentId: null, error: "Only educators and parents can generate assignments" };
  }
  if (profile.role === "educator" && profile.schoolDisabled) {
    return { assignmentId: null, error: SCHOOL_DISABLED_ERROR };
  }

  if (!SUBJECTS.includes(input.subject)) return { assignmentId: null, error: "Invalid subject" };
  const topic = input.topic.trim();
  if (!topic) return { assignmentId: null, error: "Enter a topic" };
  if (topic.length > MAX_TOPIC_LENGTH) return { assignmentId: null, error: `Topic must be ${MAX_TOPIC_LENGTH} characters or fewer` };
  const questionCount = Math.min(MAX_QUESTIONS, Math.max(MIN_QUESTIONS, input.questionCount ?? 7));

  const supabase = await createClient();
  const { studentIds, error: targetError } = await resolveTargetStudentIds(supabase, profile.id, profile.role, input.target);
  if (targetError) return { assignmentId: null, error: targetError };

  const max = profile.role === "educator" ? 1 : hasProAccess(await getEntitlement(supabase, profile.id)) ? 3 : 1;
  const { data: allowed } = (await supabase.rpc("try_consume_assignment_generation", { p_max: max })) as {
    data: boolean | null;
  };
  if (!allowed) return { assignmentId: null, error: "Weekly generation limit reached" };

  const gradeLabel = await resolveGradeLabel(supabase, input.subject, input.target, studentIds);
  const generated = await generateAssignmentQuestions(input.subject, gradeLabel, topic, questionCount);
  if (generated.length < MIN_QUESTIONS) {
    // The week's quota slot is already spent at this point — an accepted v1
    // tradeoff (see 077_assignments.sql), not silently swallowed. Requiring
    // the full MIN_QUESTIONS (not just >0) avoids shipping a thin assignment
    // when Claude's response was partly malformed and filtered out.
    return { assignmentId: null, error: "Question generation failed — please try again" };
  }

  const admin = createAdminClient();
  const { data: assignment, error: insertError } = await admin
    .from("assignments")
    .insert({ created_by: profile.id, subject: input.subject, topic, grade_label: gradeLabel })
    .select("id")
    .single();
  if (insertError || !assignment) return { assignmentId: null, error: "Failed to create assignment" };
  const assignmentId = (assignment as { id: string }).id;

  const { error: questionsError } = await admin.from("assignment_questions").insert(
    generated.map((q, index) => ({
      assignment_id: assignmentId,
      position: index + 1,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      explanation: q.explanation,
    }))
  );
  if (questionsError) {
    await admin.from("assignments").delete().eq("id", assignmentId);
    return { assignmentId: null, error: "Failed to save generated questions" };
  }

  const { error: targetsError } = await admin
    .from("assignment_targets")
    .insert(studentIds.map((studentId) => ({ assignment_id: assignmentId, student_id: studentId })));
  if (targetsError) {
    await admin.from("assignments").delete().eq("id", assignmentId);
    return { assignmentId: null, error: "Failed to assign targets" };
  }

  revalidatePath(profile.role === "educator" ? "/educator/assignments" : "/parent/assignments");
  return { assignmentId, error: null };
}

async function loadOwnedDraft(assignmentId: string, creatorId: string) {
  const supabase = await createClient();
  const assignment = await getAssignmentById(supabase, assignmentId);
  if (!assignment || assignment.created_by !== creatorId) return null;
  if (assignment.status !== "draft") return null;
  return { supabase, assignment };
}

export async function updateAssignmentQuestion(
  assignmentId: string,
  questionId: string,
  fields: { prompt?: string; options?: string[] | null; answer?: string; explanation?: string | null }
): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  const owned = await loadOwnedDraft(assignmentId, profile.id);
  if (!owned) return { error: "Assignment not found or no longer editable" };

  const update: Record<string, unknown> = {};
  if (fields.prompt !== undefined) update["prompt"] = fields.prompt.trim();
  if (fields.options !== undefined) update["options"] = fields.options;
  if (fields.answer !== undefined) update["answer"] = fields.answer.trim();
  if (fields.explanation !== undefined) update["explanation"] = fields.explanation;
  if (!Object.keys(update).length) return { error: null };

  const admin = createAdminClient();
  const { error } = await admin
    .from("assignment_questions")
    .update(update)
    .eq("id", questionId)
    .eq("assignment_id", assignmentId);
  if (error) return { error: "Failed to save changes" };

  revalidatePath(`/${profile.role}/assignments/${assignmentId}`);
  return { error: null };
}

export async function discardAssignmentQuestion(assignmentId: string, questionId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  const owned = await loadOwnedDraft(assignmentId, profile.id);
  if (!owned) return { error: "Assignment not found or no longer editable" };

  const admin = createAdminClient();
  const { error } = await admin
    .from("assignment_questions")
    .delete()
    .eq("id", questionId)
    .eq("assignment_id", assignmentId);
  if (error) return { error: "Failed to discard question" };

  revalidatePath(`/${profile.role}/assignments/${assignmentId}`);
  return { error: null };
}

export async function discardAssignment(assignmentId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  const owned = await loadOwnedDraft(assignmentId, profile.id);
  if (!owned) return { error: "Assignment not found or no longer editable" };

  const admin = createAdminClient();
  const { error } = await admin.from("assignments").delete().eq("id", assignmentId);
  if (error) return { error: "Failed to discard assignment" };

  revalidatePath(profile.role === "educator" ? "/educator/assignments" : "/parent/assignments");
  return { error: null };
}

export async function approveAssignment(assignmentId: string): Promise<{ error: string | null }> {
  const profile = await getProfile();
  if (!profile) return { error: "Unauthorized" };
  const owned = await loadOwnedDraft(assignmentId, profile.id);
  if (!owned) return { error: "Assignment not found or no longer editable" };

  const admin = createAdminClient();
  const [{ count: questionCount }, { count: targetCount }] = await Promise.all([
    admin.from("assignment_questions").select("id", { count: "exact", head: true }).eq("assignment_id", assignmentId),
    admin.from("assignment_targets").select("id", { count: "exact", head: true }).eq("assignment_id", assignmentId),
  ]);
  if (!questionCount) return { error: "Add at least one question before approving" };
  if (!targetCount) return { error: "This assignment has no students to assign to" };

  const { error } = await admin
    .from("assignments")
    .update({ status: "approved", approved_at: new Date().toISOString(), approved_by: profile.id })
    .eq("id", assignmentId);
  if (error) return { error: "Failed to approve assignment" };

  revalidatePath(profile.role === "educator" ? "/educator/assignments" : "/parent/assignments");
  revalidatePath(`/${profile.role}/assignments/${assignmentId}`);
  return { error: null };
}

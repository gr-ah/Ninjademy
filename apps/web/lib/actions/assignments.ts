"use server";

import { revalidatePath } from "next/cache";
import type { AssignmentTargetInput, Subject } from "@ninjademy/types";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { verifyClassOwnership, verifyStudentAccess, getRosterForClass } from "@/lib/queries/schools";
import { verifyChildOwnership, getChildren, getEntitlement } from "@/lib/queries/users";
import { getBeltDifficulty, TOTAL_LEVELS } from "@/lib/belts";
import { getCurriculumTier } from "@/lib/curriculum";
import { gradeLabel as curriculumGradeLabel } from "@/lib/curriculum-grade-groups";
import { hasProAccess } from "@/lib/entitlements";
import { generateAssignmentQuestions } from "@/lib/ai-assignments";
import { getAssignmentById } from "@/lib/queries/assignments";
import { SUBJECTS } from "@/lib/subject-config";

const SCHOOL_DISABLED_ERROR = "Your school's access has been disabled. Contact Ninjademy support for help.";
// Every generated assignment covers general grade-level practice for the
// picked subject — there's no adult-authored topic anymore (replaced by the
// belt/grade-level picker in the generate form), so this is a fixed label
// rather than free text.
const DEFAULT_TOPIC = "General practice";
const MIN_QUESTIONS = 5;
// UI only ever offers 10 or 20 (see generate-assignment-form.tsx in both
// educator/parent dashboards) — this is the server-side ceiling regardless
// of what a caller sends.
const MAX_QUESTIONS = 20;
const EDUCATOR_WEEKLY_ASSIGNMENT_LIMIT = 5;
const PARENT_FREE_WEEKLY_ASSIGNMENT_LIMIT = 3;
const PARENT_PRO_WEEKLY_ASSIGNMENT_LIMIT = 10;

interface GenerateAssignmentInput {
  subject: Subject;
  level: number;
  questionCount?: number;
  target: AssignmentTargetInput;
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
  if (!Number.isInteger(input.level) || input.level < 1 || input.level > TOTAL_LEVELS) {
    return { assignmentId: null, error: "Invalid grade level" };
  }
  const questionCount = Math.min(MAX_QUESTIONS, Math.max(MIN_QUESTIONS, input.questionCount ?? 7));

  const supabase = await createClient();
  const { studentIds, error: targetError } = await resolveTargetStudentIds(supabase, profile.id, profile.role, input.target);
  if (targetError) return { assignmentId: null, error: targetError };

  // Temporary escape hatch for troubleshooting assignment generation in dev
  // — unset (or anything other than "false") keeps the quota enforced, so a
  // misconfigured env var fails closed rather than silently disabling the
  // cap everywhere, including prod. Set ASSIGNMENT_GENERATION_QUOTA_ENABLED
  // to "false" only in the dev environment's own env vars, then remove this
  // check once troubleshooting is done.
  const quotaEnabled = process.env["ASSIGNMENT_GENERATION_QUOTA_ENABLED"] !== "false";
  if (quotaEnabled) {
    const max =
      profile.role === "educator"
        ? EDUCATOR_WEEKLY_ASSIGNMENT_LIMIT
        : hasProAccess(await getEntitlement(supabase, profile.id))
          ? PARENT_PRO_WEEKLY_ASSIGNMENT_LIMIT
          : PARENT_FREE_WEEKLY_ASSIGNMENT_LIMIT;
    const { data: allowed } = (await supabase.rpc("try_consume_assignment_generation", { p_max: max })) as {
      data: boolean | null;
    };
    if (!allowed) return { assignmentId: null, error: "Weekly generation limit reached" };
  }

  // Same computation the belt/grade-level picker uses to label its options
  // (components/belt-picker.tsx) — must match exactly, or the generated
  // assignment's stored grade_label disagrees with what the adult picked.
  const gradeLabel = curriculumGradeLabel(getCurriculumTier(input.subject, getBeltDifficulty(input.level)).grade);
  const generated = await generateAssignmentQuestions(input.subject, gradeLabel, DEFAULT_TOPIC, questionCount);
  if (generated.length < MIN_QUESTIONS) {
    // The week's quota slot is already spent at this point — an accepted v1
    // tradeoff (see 079_assignments.sql), not silently swallowed. Requiring
    // the full MIN_QUESTIONS (not just >0) avoids shipping a thin assignment
    // when Claude's response was partly malformed and filtered out.
    return { assignmentId: null, error: "Question generation failed — please try again" };
  }

  const admin = createAdminClient();
  const { data: assignment, error: insertError } = await admin
    .from("assignments")
    .insert({
      created_by: profile.id,
      subject: input.subject,
      topic: DEFAULT_TOPIC,
      grade_label: gradeLabel,
      target_type: input.target.type,
    })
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

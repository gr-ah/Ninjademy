import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authGameplayRequest } from "@/lib/api-auth";
import { answerRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase-admin";
import { normalizeAnswer } from "@/lib/normalize-answer";

interface AnswerResult {
  correct: boolean;
  explanation: string | null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: assignmentId } = await params;

  const auth = await authGameplayRequest(request);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Unauthorized" }, { status: 401 });
  }
  const { userId, supabase } = auth;

  const { success: rateLimitOk } = await answerRateLimit.limit(userId);
  if (!rateLimitOk) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Rate limit exceeded" }, { status: 429 });
  }

  let body: { questionId?: string; answer?: string };
  try {
    body = (await request.json()) as { questionId?: string; answer?: string };
  } catch {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Invalid JSON" }, { status: 400 });
  }

  const { questionId, answer } = body;
  if (!questionId || answer === undefined || answer === null) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Missing questionId or answer" }, { status: 400 });
  }

  // Confirm this student is an actual target of an approved assignment
  // before anything else — get_assignment_question_detail re-checks this
  // itself, but this gives a clean 404 for a mismatched assignmentId/questionId
  // pair rather than a confusing "answer not accepted" further down. A plain
  // table filter (not an auth.uid()-checking RLS policy/RPC), so it works
  // correctly under both the real user's RLS client and delegate mode's
  // admin client.
  const { data: targetRow } = await supabase
    .from("assignment_targets")
    .select("id, assignments!inner(status)")
    .eq("assignment_id", assignmentId)
    .eq("student_id", userId)
    .single();
  const isApproved = (targetRow as unknown as { assignments: { status: string } } | null)?.assignments.status === "approved";
  if (!isApproved) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Assignment not found" }, { status: 404 });
  }

  // Replay guard — once answered, don't re-grade. Unlike the session answer
  // route (which allows a wrong-answer retry as part of adaptive requeuing),
  // an assignment question is graded once: allowing resubmission would let a
  // student brute-force a fill-in answer past a reviewed/approved question.
  const { data: existingRow } = await supabase
    .from("assignment_answers")
    .select("is_correct, answered_at")
    .eq("assignment_question_id", questionId)
    .eq("student_id", userId)
    .maybeSingle();
  const existing = existingRow as { is_correct: boolean | null; answered_at: string | null } | null;

  // get_assignment_question_detail's p_user_id is only trusted when the
  // caller is the service_role admin client (delegate mode) — see
  // 078_fix_delegate_assignment_question_detail.sql. A regular authenticated
  // caller's p_user_id is ignored server-side in favor of auth.uid().
  const { data: detailRows } = (await supabase.rpc("get_assignment_question_detail", {
    p_assignment_question_id: questionId,
    p_user_id: userId,
  })) as { data: { answer: string; explanation: string | null }[] | null };
  const detail = detailRows?.[0];
  if (!detail) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Question not found" }, { status: 404 });
  }

  if (existing?.answered_at) {
    return NextResponse.json<ApiResponse<AnswerResult>>({
      data: { correct: !!existing.is_correct, explanation: detail.explanation },
      error: null,
    });
  }

  const correct = normalizeAnswer(detail.answer) === normalizeAnswer(String(answer));

  const admin = createAdminClient();
  const { error: upsertError } = await admin.from("assignment_answers").upsert(
    {
      assignment_question_id: questionId,
      student_id: userId,
      student_answer: answer,
      is_correct: correct,
      answered_at: new Date().toISOString(),
    },
    { onConflict: "assignment_question_id,student_id" }
  );
  if (upsertError) {
    return NextResponse.json<ApiResponse<null>>({ data: null, error: "Failed to record answer" }, { status: 500 });
  }

  return NextResponse.json<ApiResponse<AnswerResult>>({
    data: { correct, explanation: detail.explanation },
    error: null,
  });
}

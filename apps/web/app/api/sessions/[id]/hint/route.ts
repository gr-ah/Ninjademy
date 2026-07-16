import { NextResponse, after } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authGameplayRequest } from "@/lib/api-auth";
import { getSession } from "@/lib/queries/sessions";
import { getFullQuestion, countAnsweredInSession } from "@/lib/queries/answers";
import { getHintsDisabled } from "@/lib/queries/users";
import { getAnthropicClient, AI_MODEL } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase-admin";
import { normalizeAnswer } from "@/lib/normalize-answer";
import { CHUNK_SIZE } from "@/lib/belts";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  const auth = await authGameplayRequest(request);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  let body: { questionId?: string; type?: "hint" | "eliminate" };
  try {
    body = await request.json() as { questionId?: string; type?: "hint" | "eliminate" };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { questionId, type = "hint" } = body;
  if (!questionId) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing questionId" },
      { status: 400 }
    );
  }

  const session = await getSession(supabase, sessionId);
  if (!session || session.user_id !== userId) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Session not found" },
      { status: 404 }
    );
  }

  const question = await getFullQuestion(supabase, questionId, userId);
  if (!question) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Question not found" },
      { status: 404 }
    );
  }

  // "Skip one wrong answer" power-up — only ever offered client-side before a
  // boss question, but re-verified here since this reveals partial answer
  // info: re-derive boss-eligibility server-side rather than trusting the client.
  if (type === "eliminate") {
    const answeredSoFar = await countAnsweredInSession(supabase, sessionId);
    const bossEligible = answeredSoFar % CHUNK_SIZE === CHUNK_SIZE - 1;
    const wrongOption = bossEligible
      ? (question.options ?? []).find((opt) => normalizeAnswer(opt) !== normalizeAnswer(question.answer)) ?? null
      : null;
    return NextResponse.json<ApiResponse<{ eliminateOption: string | null }>>({
      data: { eliminateOption: wrongOption },
      error: null,
    });
  }

  if (await getHintsDisabled(supabase, userId)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Hints are disabled for this account" },
      { status: 403 }
    );
  }

  if (question.hint) {
    return NextResponse.json<ApiResponse<{ hint: string }>>({
      data: { hint: question.hint },
      error: null,
    });
  }

  const optionsLine = question.options?.length
    ? `Answer choices: ${question.options.join(" | ")}\n`
    : "";

  const message = await getAnthropicClient().messages.create({
    model: AI_MODEL,
    max_tokens: 150,
    messages: [
      {
        role: "user",
        content: `You help young students (grades K–7). Answer in 1–2 friendly sentences.

Question: ${question.prompt}
${optionsLine}Correct answer: ${question.answer}

Give a hint that guides the student toward the correct answer without revealing it.`,
      },
    ],
  });

  const hint = message.content[0]?.type === "text" ? message.content[0].text.trim() : "";

  if (hint) {
    after(async () => {
      await createAdminClient().from("questions").update({ hint }).eq("id", questionId);
    });
  }

  return NextResponse.json<ApiResponse<{ hint: string }>>({
    data: { hint },
    error: null,
  });
}

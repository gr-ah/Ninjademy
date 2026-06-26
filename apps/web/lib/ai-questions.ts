import type { Subject, QuestionType } from "@ninjademy/types";
import { getAnthropicClient, AI_MODEL } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase-admin";
import type { ClientQuestion } from "@/lib/questions";
import type { WrongQuestion } from "@/lib/queries/sessions";

const VALID_TYPES: QuestionType[] = ["multiple-choice", "true-false", "fill-in"];

type RawQuestion = {
  type: string;
  prompt: string;
  options?: string[];
  answer: string;
  explanation?: string;
};

export async function generateRemedialQuestions(
  subject: Subject,
  beltDifficulty: number,
  wrongQuestions: WrongQuestion[],
  count: number = 5
): Promise<ClientQuestion[]> {
  const gradeLabel = beltDifficulty === 1 ? "Kindergarten" : `Grade ${beltDifficulty - 1}`;
  const wrongList = wrongQuestions
    .map((q) => `- "${q.prompt}" (correct answer: ${q.answer})`)
    .join("\n");

  const message = await getAnthropicClient().messages.create({
    model: AI_MODEL,
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: `Generate ${count} ${subject} questions for a ${gradeLabel} student.

The student got these wrong — create questions targeting the same concepts with different wording:
${wrongList}

Return ONLY a JSON array, no markdown, no other text:
[{"type":"multiple-choice","prompt":"...","options":["A","B","C","D"],"answer":"B","explanation":"..."}]

Rules:
- type must be "multiple-choice", "true-false", or "fill-in"
- multiple-choice: exactly 4 options, answer must match one option exactly
- true-false: options must be ["True","False"], answer must be "True" or "False"
- fill-in: omit the options field, answer is a short string
- Keep prompts age-appropriate for ${gradeLabel}`,
      },
    ],
  });

  const raw = message.content[0]?.type === "text" ? message.content[0].text.trim() : "[]";
  const cleaned = raw.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");

  let parsed: RawQuestion[];
  try {
    parsed = JSON.parse(cleaned) as RawQuestion[];
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  const valid = parsed.filter(
    (q): q is RawQuestion =>
      VALID_TYPES.includes(q.type as QuestionType) &&
      typeof q.prompt === "string" &&
      q.prompt.length > 0 &&
      typeof q.answer === "string" &&
      q.answer.length > 0
  );

  if (!valid.length) return [];

  const level = wrongQuestions[0]?.level ?? beltDifficulty;
  const admin = createAdminClient();
  const { data: inserted } = await admin
    .from("questions")
    .insert(
      valid.map((q) => ({
        subject,
        level,
        type: q.type,
        prompt: q.prompt,
        options: q.options ?? null,
        answer: q.answer,
        explanation: q.explanation ?? null,
      }))
    )
    .select("id, type, prompt, options");

  return (inserted ?? []).map((q: { id: string; type: string; prompt: string; options: string[] | null }) => ({
    id: q.id,
    type: q.type as QuestionType,
    prompt: q.prompt,
    options: q.options ?? null,
  }));
}

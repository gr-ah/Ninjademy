import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import { selectAdaptiveQuestions } from "@/lib/questions";
import type { ApiResponse } from "@kol/types";
import type { Subject } from "@kol/types";
import type { ClientQuestion } from "@/lib/questions";

const VALID_SUBJECTS: Subject[] = [
  "math",
  "reading",
  "science",
  "writing",
  "coding",
];

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const subject = searchParams.get("subject");
  const levelParam = searchParams.get("level");

  if (!subject || !VALID_SUBJECTS.includes(subject as Subject)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid subject" },
      { status: 400 }
    );
  }

  const level = parseInt(levelParam ?? "", 10);
  if (!levelParam || isNaN(level) || level < 1) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid level" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const questions = await selectAdaptiveQuestions(
    supabase,
    subject as Subject,
    level
  );

  return NextResponse.json<ApiResponse<ClientQuestion[]>>({
    data: questions,
    error: null,
  });
}

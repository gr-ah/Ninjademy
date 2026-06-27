import { authRequest } from "@/lib/api-auth";
import { NextResponse } from "next/server";
import { selectAdaptiveQuestions } from "@/lib/questions";
import type { ApiResponse } from "@ninjademy/types";
import type { Subject } from "@ninjademy/types";
import type { ClientQuestion } from "@/lib/questions";
import { SUBJECTS } from "@/lib/subject-config";
import { getBeltDifficulty } from "@/lib/belts";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { questionsRateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const auth = await authRequest(request);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { success: rateLimitOk } = await questionsRateLimit.limit(auth.userId);
  if (!rateLimitOk) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Rate limit exceeded" },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const subject = searchParams.get("subject");
  const levelParam = searchParams.get("level");

  if (!subject || !SUBJECTS.includes(subject as Subject)) {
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

  const subjectLevel = await getSubjectLevel(auth.supabase, auth.userId, subject as Subject);
  const actualLevel = subjectLevel?.level ?? 1;
  if (Math.abs(level - actualLevel) > 2) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Level out of range" },
      { status: 403 }
    );
  }

  const questions = await selectAdaptiveQuestions(
    auth.supabase,
    subject as Subject,
    getBeltDifficulty(level)
  );

  return NextResponse.json<ApiResponse<ClientQuestion[]>>({
    data: questions,
    error: null,
  });
}

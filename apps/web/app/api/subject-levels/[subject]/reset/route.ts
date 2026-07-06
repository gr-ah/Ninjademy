import { NextResponse } from "next/server";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { authGameplayRequest } from "@/lib/api-auth";
import { SUBJECTS } from "@/lib/subject-config";
import { getSubjectLevel, resetSubjectLevel, logSubjectLevelReset } from "@/lib/queries/subject-levels";
import { TOTAL_LEVELS } from "@/lib/belts";

type OkResponse = { level: number; xp: number };

export async function POST(
  req: Request,
  { params }: { params: Promise<{ subject: string }> }
) {
  const { subject } = await params;
  if (!SUBJECTS.includes(subject as Subject)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid subject" },
      { status: 400 }
    );
  }

  const auth = await authGameplayRequest(req);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  let body: { targetLevel?: unknown };
  try {
    body = (await req.json()) as { targetLevel?: unknown };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const targetLevel = Number(body.targetLevel);
  if (!Number.isInteger(targetLevel) || targetLevel < 1 || targetLevel > TOTAL_LEVELS) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid targetLevel" },
      { status: 400 }
    );
  }

  const current = await getSubjectLevel(supabase, userId, subject as Subject);
  if (!current) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "No progress to reset" },
      { status: 404 }
    );
  }
  // A "reset" can only move backward — resetting to a level not yet reached
  // would be a level-up, not a reset.
  if (targetLevel > current.level) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Cannot reset to a level you haven't reached" },
      { status: 400 }
    );
  }

  // Close any open session for this subject so a later resume can't undo the reset.
  await supabase
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("subject", subject)
    .is("ended_at", null);

  const { error } = await resetSubjectLevel(supabase, userId, subject as Subject, targetLevel);
  if (error) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: error.message },
      { status: 500 }
    );
  }

  // Best-effort: the level reset above already succeeded, so a logging
  // failure here shouldn't fail the request or roll back the reset.
  await logSubjectLevelReset(supabase, userId, subject as Subject, current.level, targetLevel);

  return NextResponse.json<ApiResponse<OkResponse>>({
    data: { level: targetLevel, xp: 0 },
    error: null,
  });
}

import { NextResponse } from "next/server";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { verifyChildOwnership } from "@/lib/queries/users";
import { resetSubjectLevel } from "@/lib/queries/subject-levels";
import { createAdminClient } from "@/lib/supabase-admin";
import { SUBJECTS } from "@/lib/subject-config";

type OkResponse = { ok: true };

export async function POST(req: Request) {
  const auth = await authRequest(req);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  let body: { childId?: string; subject?: string };
  try {
    body = (await req.json()) as { childId?: string; subject?: string };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { childId, subject } = body;
  if (!childId || !subject || !SUBJECTS.includes(subject as Subject)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing or invalid childId or subject" },
      { status: 400 }
    );
  }

  const owned = await verifyChildOwnership(supabase, childId, userId);
  if (!owned) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Not your child" },
      { status: 403 }
    );
  }

  // Close open sessions before reset to prevent resume from undoing it
  const admin = createAdminClient();
  await admin
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", childId)
    .eq("subject", subject)
    .is("ended_at", null);

  const { error } = await resetSubjectLevel(supabase, childId, subject as Subject);
  if (error) {
    return NextResponse.json<ApiResponse<OkResponse>>(
      { data: null, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json<ApiResponse<OkResponse>>({ data: { ok: true }, error: null });
}

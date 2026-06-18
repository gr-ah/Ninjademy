import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { getSession, closeSession } from "@/lib/queries/sessions";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  const auth = await authRequest(request);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  const session = await getSession(supabase, sessionId);

  if (!session || session.user_id !== userId) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Session not found" },
      { status: 404 }
    );
  }

  const endedAt = new Date().toISOString();
  await closeSession(supabase, sessionId);

  return NextResponse.json<ApiResponse<{ endedAt: string }>>({
    data: { endedAt },
    error: null,
  });
}

import { NextResponse } from "next/server";
import type { ApiResponse } from "@kol/types";
import { authRequest } from "@/lib/api-auth";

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

  const { data: session } = await supabase
    .from("game_sessions")
    .select("user_id")
    .eq("id", sessionId)
    .single();

  if (!session || session.user_id !== userId) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Session not found" },
      { status: 404 }
    );
  }

  const endedAt = new Date().toISOString();
  await supabase
    .from("game_sessions")
    .update({ ended_at: endedAt })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .is("ended_at", null);

  return NextResponse.json<ApiResponse<{ endedAt: string }>>({
    data: { endedAt },
    error: null,
  });
}

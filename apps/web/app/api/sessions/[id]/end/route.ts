import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import type { ApiResponse } from "@kol/types";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  const supabase = await createClient();
  const user = await getUser();
  if (!user) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { data: session } = await supabase
    .from("game_sessions")
    .select("user_id")
    .eq("id", sessionId)
    .single();

  if (!session || session.user_id !== user.id) {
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
    .eq("user_id", user.id)
    .is("ended_at", null);

  return NextResponse.json<ApiResponse<{ endedAt: string }>>({
    data: { endedAt },
    error: null,
  });
}

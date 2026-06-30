import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authGameplayRequest } from "@/lib/api-auth";
import { closeSession } from "@/lib/queries/sessions";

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

  // Scoped to auth.userId (the delegated child in delegate mode), so this is safe
  // under both the RLS-scoped client and the admin client.
  try {
    await closeSession(auth.supabase, sessionId, auth.userId);
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Failed to close session" },
      { status: 500 }
    );
  }

  return NextResponse.json<ApiResponse<{ endedAt: string }>>({
    data: { endedAt: new Date().toISOString() },
    error: null,
  });
}

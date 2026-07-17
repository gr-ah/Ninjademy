import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { verifyChildOwnership, setChildHintsDisabled } from "@/lib/queries/users";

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

  let body: { childId?: string; disabled?: boolean };
  try {
    body = (await req.json()) as { childId?: string; disabled?: boolean };
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { childId, disabled } = body;
  if (!childId || typeof disabled !== "boolean") {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing childId or disabled" },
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

  const { error } = await setChildHintsDisabled(supabase, childId, userId, disabled);
  if (error) {
    return NextResponse.json<ApiResponse<OkResponse>>(
      { data: null, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json<ApiResponse<OkResponse>>({ data: { ok: true }, error: null });
}

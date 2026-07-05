import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { getChildren } from "@/lib/queries/users";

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

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .single() as { data: { role: string } | null };
  if (!profile || profile.role !== "parent") {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 403 }
    );
  }

  const children = await getChildren(supabase, userId);
  if (children.length > 0) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: `Remove all children before deleting your account (${children.length} remaining).` },
      { status: 409 }
    );
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json<ApiResponse<OkResponse>>({ data: { ok: true }, error: null });
}

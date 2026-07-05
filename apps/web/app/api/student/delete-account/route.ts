import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { isMinor } from "@/lib/age";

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
    .select("role, parent_id, birth_month, birth_year")
    .eq("id", userId)
    .single() as {
      data: { role: string; parent_id: string | null; birth_month: number | null; birth_year: number | null } | null;
    };
  if (!profile || profile.role !== "student") {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 403 }
    );
  }
  if (profile.parent_id !== null) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Your account is linked to a parent. Ask them to remove the link first." },
      { status: 409 }
    );
  }
  if (!profile.birth_month || !profile.birth_year || isMinor(profile.birth_month, profile.birth_year)) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "You must be 13 or older to delete your own account." },
      { status: 403 }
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

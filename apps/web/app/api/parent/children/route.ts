import { NextResponse } from "next/server";
import type { ApiResponse } from "@ninjademy/types";
import type { Subject } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { createChildAccountCore } from "@/lib/child-account";

type OkResponse = { ok: true };

interface CreateChildBody {
  name?: string;
  username?: string;
  password?: string;
  birthMonth?: number;
  birthYear?: number;
  recoveryEmail?: string;
  startingLevels?: Partial<Record<Subject, number>>;
}

export async function POST(req: Request) {
  const auth = await authRequest(req);
  if (!auth) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 401 }
    );
  }
  const { userId, supabase } = auth;

  // Resolve role server-side from the authenticated user's own row — never
  // trust a client-supplied role, mirroring createChildAccountCore's contract.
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

  let body: CreateChildBody;
  try {
    body = (await req.json()) as CreateChildBody;
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { name, username, password, birthMonth, birthYear, recoveryEmail, startingLevels } = body;
  if (!name || !username || !password) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing name, username, or password" },
      { status: 400 }
    );
  }

  const result = await createChildAccountCore({
    parentId: userId,
    parentRole: profile.role,
    name,
    username,
    password,
    birthMonth,
    birthYear,
    recoveryEmail,
    startingLevels,
  });

  if (result.error) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: result.error },
      { status: 400 }
    );
  }

  return NextResponse.json<ApiResponse<OkResponse>>({ data: { ok: true }, error: null });
}

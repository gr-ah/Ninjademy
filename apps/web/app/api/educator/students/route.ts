import { NextResponse } from "next/server";
import type { ApiResponse, Subject } from "@ninjademy/types";
import { authRequest } from "@/lib/api-auth";
import { verifyClassOwnership, getStaffSchool } from "@/lib/queries/schools";
import { createAdminClient } from "@/lib/supabase-admin";
import { createStudentAccountCore } from "@/lib/student-account";

// Matches apps/web/app/(app)/educator/actions.ts's SCHOOL_DISABLED_ERROR —
// this route has no shared module with actions.ts, so the string is
// duplicated rather than exported from a "use server" file (see
// student-account.ts's header comment for why).
const SCHOOL_DISABLED_ERROR = "Your school's access has been disabled. Contact Ninjademy support for help.";

interface CreateStudentBody {
  classId?: string;
  name?: string;
  recoveryEmail?: string;
  startingLevels?: Partial<Record<Subject, number>>;
}

interface CreatedStudent {
  username: string;
  temporaryPassword: string;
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
  // trust a client-supplied role, mirroring the parent-side route's contract.
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .single() as { data: { role: string } | null };
  if (!profile || profile.role !== "educator") {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Unauthorized" },
      { status: 403 }
    );
  }

  const school = await getStaffSchool(supabase, userId);
  if (school?.disabledAt) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: SCHOOL_DISABLED_ERROR },
      { status: 403 }
    );
  }

  let body: CreateStudentBody;
  try {
    body = (await req.json()) as CreateStudentBody;
  } catch {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  const { classId, name, recoveryEmail, startingLevels } = body;
  if (!classId || !name) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Missing classId or name" },
      { status: 400 }
    );
  }

  const owns = await verifyClassOwnership(supabase, classId, userId);
  if (!owns) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: "Not your class" },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const result = await createStudentAccountCore(admin, classId, name, recoveryEmail, startingLevels);

  if (result.error || !result.username || !result.temporaryPassword) {
    return NextResponse.json<ApiResponse<null>>(
      { data: null, error: result.error ?? "Failed to create account" },
      { status: 400 }
    );
  }

  return NextResponse.json<ApiResponse<CreatedStudent>>({
    data: { username: result.username, temporaryPassword: result.temporaryPassword },
    error: null,
  });
}

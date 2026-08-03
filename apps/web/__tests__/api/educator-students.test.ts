import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/educator/students/route";

vi.mock("@/lib/api-auth", () => ({ authRequest: vi.fn() }));
vi.mock("@/lib/queries/schools", () => ({ verifyClassOwnership: vi.fn(), getStaffSchool: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/student-account", () => ({ createStudentAccountCore: vi.fn() }));

import { authRequest } from "@/lib/api-auth";
import { verifyClassOwnership, getStaffSchool } from "@/lib/queries/schools";
import { createStudentAccountCore } from "@/lib/student-account";

// A thenable chain — every method returns itself; resolves to `result` when awaited
function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    eq: () => self,
    single: () => Promise.resolve(result),
  };
  return self;
}

function postReq(body: Record<string, unknown>) {
  return new Request("http://localhost/api/educator/students", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeSupabase(profile: { role: string } | null) {
  return { from: vi.fn(() => chain({ data: profile })) };
}

const validBody = { classId: "class-1", name: "Ava Chen" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(authRequest).mockResolvedValue({
    userId: "educator-1",
    supabase: makeSupabase({ role: "educator" }),
  } as unknown as Awaited<ReturnType<typeof authRequest>>);
  vi.mocked(verifyClassOwnership).mockResolvedValue(true);
  vi.mocked(getStaffSchool).mockResolvedValue({ disabledAt: null } as unknown as Awaited<ReturnType<typeof getStaffSchool>>);
  vi.mocked(createStudentAccountCore).mockResolvedValue({
    error: null,
    studentId: "student-1",
    username: "ava_chen",
    temporaryPassword: "temp-pass-123",
  });
});

describe("POST /api/educator/students", () => {
  it("returns 401 when unauthenticated", async () => {
    vi.mocked(authRequest).mockResolvedValue(null);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(401);
    expect(createStudentAccountCore).not.toHaveBeenCalled();
  });

  it("returns 403 when the caller's own row is not an educator", async () => {
    vi.mocked(authRequest).mockResolvedValue({
      userId: "user-1",
      supabase: makeSupabase({ role: "parent" }),
    } as unknown as Awaited<ReturnType<typeof authRequest>>);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(403);
    expect(verifyClassOwnership).not.toHaveBeenCalled();
    expect(createStudentAccountCore).not.toHaveBeenCalled();
  });

  it("returns 403 when the caller's school has been disabled", async () => {
    vi.mocked(getStaffSchool).mockResolvedValue({
      disabledAt: "2026-01-01T00:00:00Z",
    } as unknown as Awaited<ReturnType<typeof getStaffSchool>>);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(403);
    expect(verifyClassOwnership).not.toHaveBeenCalled();
    expect(createStudentAccountCore).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost/api/educator/students", {
      method: "POST",
      body: "not json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it.each([{}, { classId: "class-1" }, { name: "Ava Chen" }])(
    "returns 400 when required fields are missing: %j",
    async (body) => {
      const res = await POST(postReq(body));
      expect(res.status).toBe(400);
      expect(createStudentAccountCore).not.toHaveBeenCalled();
    }
  );

  it("returns 403 when the class isn't owned by the caller's school (never trusting a client-supplied classId blindly)", async () => {
    vi.mocked(verifyClassOwnership).mockResolvedValue(false);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(403);
    expect(createStudentAccountCore).not.toHaveBeenCalled();
  });

  it("calls verifyClassOwnership with the authenticated userId (never a client-supplied one)", async () => {
    await POST(postReq({ ...validBody, userId: "attacker-supplied-id" }));
    expect(verifyClassOwnership).toHaveBeenCalledWith(expect.anything(), "class-1", "educator-1");
  });

  it("passes through optional fields including startingLevels", async () => {
    await POST(postReq({ ...validBody, recoveryEmail: "staff@example.com", startingLevels: { math: 11 } }));
    expect(createStudentAccountCore).toHaveBeenCalledWith(
      expect.anything(),
      "class-1",
      "Ava Chen",
      "staff@example.com",
      { math: 11 }
    );
  });

  it("returns 200 with the generated credentials on success", async () => {
    const res = await POST(postReq(validBody));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({ data: { username: "ava_chen", temporaryPassword: "temp-pass-123" }, error: null });
  });

  it("returns 400 with the core's error message on failure", async () => {
    vi.mocked(createStudentAccountCore).mockResolvedValue({ error: "That username is taken — try another." });
    const res = await POST(postReq(validBody));
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json).toEqual({ data: null, error: "That username is taken — try another." });
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/parent/children/route";

vi.mock("@/lib/api-auth", () => ({ authRequest: vi.fn() }));
vi.mock("@/lib/child-account", () => ({ createChildAccountCore: vi.fn() }));

import { authRequest } from "@/lib/api-auth";
import { createChildAccountCore } from "@/lib/child-account";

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
  return new Request("http://localhost/api/parent/children", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeSupabase(profile: { role: string } | null) {
  return { from: vi.fn(() => chain({ data: profile })) };
}

const validBody = { name: "Alex", username: "alex_01", password: "securepass1" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(authRequest).mockResolvedValue({
    userId: "parent-1",
    supabase: makeSupabase({ role: "parent" }),
  } as unknown as Awaited<ReturnType<typeof authRequest>>);
  vi.mocked(createChildAccountCore).mockResolvedValue({ error: null });
});

describe("POST /api/parent/children", () => {
  it("returns 401 when unauthenticated", async () => {
    vi.mocked(authRequest).mockResolvedValue(null);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(401);
    expect(createChildAccountCore).not.toHaveBeenCalled();
  });

  it("returns 403 when the caller's own row is not a parent", async () => {
    vi.mocked(authRequest).mockResolvedValue({
      userId: "user-1",
      supabase: makeSupabase({ role: "student" }),
    } as unknown as Awaited<ReturnType<typeof authRequest>>);
    const res = await POST(postReq(validBody));
    expect(res.status).toBe(403);
    expect(createChildAccountCore).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost/api/parent/children", {
      method: "POST",
      body: "not json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it.each([{}, { name: "Alex" }, { name: "Alex", username: "alex_01" }])(
    "returns 400 when required fields are missing: %j",
    async (body) => {
      const res = await POST(postReq(body));
      expect(res.status).toBe(400);
      expect(createChildAccountCore).not.toHaveBeenCalled();
    }
  );

  it("calls createChildAccountCore with the authenticated parentId (never a client-supplied one)", async () => {
    await POST(postReq({ ...validBody, parentId: "attacker-supplied-id" }));
    expect(createChildAccountCore).toHaveBeenCalledWith(
      expect.objectContaining({ parentId: "parent-1", parentRole: "parent" })
    );
  });

  it("passes through optional fields including startingLevels", async () => {
    await POST(
      postReq({
        ...validBody,
        birthMonth: 6,
        birthYear: 2015,
        recoveryEmail: "parent@example.com",
        startingLevels: { math: 11 },
      })
    );
    expect(createChildAccountCore).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Alex",
        username: "alex_01",
        password: "securepass1",
        birthMonth: 6,
        birthYear: 2015,
        recoveryEmail: "parent@example.com",
        startingLevels: { math: 11 },
      })
    );
  });

  it("returns 200 with ok:true on success", async () => {
    const res = await POST(postReq(validBody));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({ data: { ok: true }, error: null });
  });

  it("returns 400 with the core's error message on failure", async () => {
    vi.mocked(createChildAccountCore).mockResolvedValue({ error: "That username is taken — try another." });
    const res = await POST(postReq(validBody));
    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json).toEqual({ data: null, error: "That username is taken — try another." });
  });
});

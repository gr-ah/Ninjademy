import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/subject-levels/[subject]/reset/route";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
// Non-delegate path: no child resolves, so gameplay uses the authed user.
vi.mock("@/lib/delegate-server", () => ({ resolveDelegateChild: vi.fn().mockResolvedValue(null) }));

// resetSubjectLevel now writes via the admin client (see
// 050_lock_down_subject_levels_writes.sql) — reset per-test below.
let adminResetUpdate: unknown = { error: null };
vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "subject_levels") return { update: () => chain(adminResetUpdate) };
      throw new Error(`unexpected admin table: ${table}`);
    },
  })),
}));

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";

function postReq(subject: string, body: Record<string, unknown>) {
  return new Request(`http://localhost/api/subject-levels/${subject}/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// A thenable chain — every method returns itself; resolves to `result` when awaited
function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    eq: () => self,
    is: () => self,
    update: () => self,
    insert: () => self,
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(result).then(res, rej),
  };
  return self;
}

const defaultLevel = { level: 25, xp: 40 };

function makeSupabase({
  subjectLevel = { data: defaultLevel as unknown },
  resetUpdate = { error: null as unknown },
  sessionClose = { error: null as unknown },
  resetLog = { error: null as unknown },
} = {}) {
  adminResetUpdate = resetUpdate;
  const resetLogInsert = vi.fn(() => chain(resetLog));
  return {
    from: vi.fn((table: string) => {
      if (table === "subject_levels") {
        return { select: () => chain(subjectLevel) };
      }
      if (table === "game_sessions") return chain(sessionClose);
      if (table === "subject_level_resets") return { insert: resetLogInsert };
      throw new Error(`unexpected table: ${table}`);
    }),
    resetLogInsert,
  };
}

function params(subject: string) {
  return { params: Promise.resolve({ subject }) };
}

beforeEach(() => {
  vi.mocked(getUser).mockResolvedValue({ id: "user-1" } as ReturnType<typeof getUser> extends Promise<infer T> ? T : never);
  vi.mocked(createClient).mockResolvedValue(makeSupabase() as unknown as Awaited<ReturnType<typeof createClient>>);
});

describe("POST /api/subject-levels/[subject]/reset", () => {
  it("returns 400 for an invalid subject", async () => {
    const res = await POST(postReq("nope", { targetLevel: 1 }), params("nope"));
    expect(res.status).toBe(400);
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const res = await POST(postReq("math", { targetLevel: 1 }), params("math"));
    expect(res.status).toBe(401);
  });

  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost/api/subject-levels/math/reset", {
      method: "POST",
      body: "not json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req, params("math"));
    expect(res.status).toBe(400);
  });

  it.each([0, -1, 1.5, 101, "abc"])("returns 400 for invalid targetLevel %p", async (targetLevel) => {
    const res = await POST(postReq("math", { targetLevel }), params("math"));
    expect(res.status).toBe(400);
  });

  it("returns 404 when the student has no progress row for the subject", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ subjectLevel: { data: null } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq("math", { targetLevel: 1 }), params("math"));
    expect(res.status).toBe(404);
  });

  it("returns 400 when targetLevel is above the current level", async () => {
    const res = await POST(postReq("math", { targetLevel: 26 }), params("math"));
    expect(res.status).toBe(400);
  });

  it("resets to the requested level with xp 0 on success", async () => {
    const res = await POST(postReq("math", { targetLevel: 11 }), params("math"));
    const { data } = await res.json();
    expect(res.status).toBe(200);
    expect(data).toEqual({ level: 11, xp: 0 });
  });

  it("allows resetting to the current level itself", async () => {
    const res = await POST(postReq("math", { targetLevel: 25 }), params("math"));
    expect(res.status).toBe(200);
  });

  it("logs a reset event with the previous and target level", async () => {
    const supabase = makeSupabase();
    vi.mocked(createClient).mockResolvedValue(
      supabase as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq("math", { targetLevel: 11 }), params("math"));
    expect(res.status).toBe(200);
    expect(supabase.resetLogInsert).toHaveBeenCalledWith({
      user_id: "user-1",
      subject: "math",
      previous_level: 25,
      target_level: 11,
    });
  });

  it("still succeeds if logging the reset event fails", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ resetLog: { error: { message: "log failed" } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq("math", { targetLevel: 11 }), params("math"));
    expect(res.status).toBe(200);
  });

  it("returns 500 when the reset update fails", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ resetUpdate: { error: { message: "db error" } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq("math", { targetLevel: 1 }), params("math"));
    expect(res.status).toBe(500);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/sessions/[id]/answer/route";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/push", () => ({ sendLevelUpPush: vi.fn() }));
// after() needs a Next request scope; run the callback inline instead.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: vi.fn((fn: () => void) => fn()) };
});

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { sendLevelUpPush } from "@/lib/push";

function postReq(body: Record<string, unknown>) {
  return new Request("http://localhost/api/sessions/sess-1/answer", {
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
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(result).then(res, rej),
  };
  return self;
}

const defaultSession = { subject: "math", user_id: "user-1", ended_at: null };
const defaultQuestion = { answer: "4", explanation: "2+2=4", level: 5 };
const defaultLevel = { xp: 100, level: 5, consecutive_correct: 1 };

function makeSupabase({
  session = { data: defaultSession as unknown },
  question = { data: defaultQuestion as unknown },
  subjectLevel = { data: defaultLevel as unknown },
  existingAnswer = { data: null as unknown },
  recordUpdate = { error: null as unknown },
  levelUpsert = { error: null as unknown },
} = {}) {
  return {
    from: vi.fn((table: string) => {
      if (table === "game_sessions") return chain(session);
      if (table === "questions") return chain(question);
      if (table === "subject_levels") return {
        select: () => chain(subjectLevel),
        upsert: vi.fn().mockResolvedValue(levelUpsert),
      };
      if (table === "session_questions") return {
        select: () => chain(existingAnswer),
        update: () => chain(recordUpdate),
      };
    }),
  };
}

const routeParams = { params: Promise.resolve({ id: "sess-1" }) };

beforeEach(() => {
  vi.mocked(getUser).mockResolvedValue({ id: "user-1" } as ReturnType<typeof getUser> extends Promise<infer T> ? T : never);
  vi.mocked(createClient).mockResolvedValue(makeSupabase() as unknown as Awaited<ReturnType<typeof createClient>>);
  vi.mocked(sendLevelUpPush).mockClear();
});

describe("POST /api/sessions/[id]/answer", () => {
  it("returns 400 on invalid JSON", async () => {
    const req = new Request("http://localhost/", {
      method: "POST",
      body: "not json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req, routeParams);
    expect(res.status).toBe(400);
  });

  it("returns 400 when questionId is missing", async () => {
    const res = await POST(postReq({ answer: "4" }), routeParams);
    expect(res.status).toBe(400);
  });

  it("returns 400 when answer is missing", async () => {
    const res = await POST(postReq({ questionId: "q-1" }), routeParams);
    expect(res.status).toBe(400);
  });

  it("returns 401 when user is not authenticated", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    expect(res.status).toBe(401);
  });

  it("returns 404 when session belongs to a different user", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ session: { data: { ...defaultSession, user_id: "other" } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    expect(res.status).toBe(404);
  });

  it("returns 404 when question does not exist", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ question: { data: null } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-99", answer: "4" }), routeParams);
    expect(res.status).toBe(404);
  });

  it("correct answer earns 10 XP and increments consecutive streak", async () => {
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.xpEarned).toBe(10);
    expect(data.consecutiveCorrect).toBe(2); // was 1, now 2
    expect(data.leveledUp).toBe(false);
    expect(sendLevelUpPush).not.toHaveBeenCalled();
  });

  it("wrong answer earns 0 XP and resets consecutive streak", async () => {
    const res = await POST(postReq({ questionId: "q-1", answer: "wrong" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(false);
    expect(data.xpEarned).toBe(0);
    expect(data.consecutiveCorrect).toBe(0);
  });

  it("3rd consecutive correct at current level triggers level up with 35 XP total", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ subjectLevel: { data: { xp: 100, level: 5, consecutive_correct: 2 } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.leveledUp).toBe(true);
    expect(data.xpEarned).toBe(35); // 10 base + 25 bonus
    expect(data.newLevel).toBe(6);
    expect(data.consecutiveCorrect).toBe(0);
    expect(sendLevelUpPush).toHaveBeenCalledWith("user-1", "math", 6);
  });

  it("correct answer at a non-current level does not count toward streak", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        // Question is level 4 but user is level 5
        question: { data: { answer: "4", explanation: null, level: 4 } },
        subjectLevel: { data: { xp: 100, level: 5, consecutive_correct: 1 } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.leveledUp).toBe(false);
    expect(data.consecutiveCorrect).toBe(1); // unchanged
  });

  it("replay guard returns stored result with xpEarned 0", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        existingAnswer: { data: { answered_at: "2024-01-01T00:00:00Z", correct: true } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(0);
    expect(data.correct).toBe(true);
  });

  it("returns 500 when recording the answer fails", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ recordUpdate: { error: { message: "constraint violation" } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    expect(res.status).toBe(500);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/sessions/[id]/answer/route";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/push", () => ({ sendLevelUpPush: vi.fn(), sendBlackBeltAchievedPush: vi.fn() }));
// Non-delegate path: no child resolves, so gameplay uses the authed user.
vi.mock("@/lib/delegate-server", () => ({ resolveDelegateChild: vi.fn().mockResolvedValue(null) }));
// after() needs a Next request scope; run the callback inline instead.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: vi.fn((fn: () => void) => fn()) };
});

const mockBlackBeltUpsert = vi.fn().mockResolvedValue({ error: null });
const mockBeltAchievementUpsert = vi.fn().mockResolvedValue({ error: null });
// subject_levels/session_questions writes moved to the admin client — reset
// per-test via makeSupabase()'s levelUpsert/recordUpdate params below.
let adminLevelUpsert: unknown = { error: null };
let adminRecordUpdate: unknown = { error: null };
vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "subject_levels") return { upsert: () => Promise.resolve(adminLevelUpsert) };
      if (table === "session_questions") return { update: () => chain(adminRecordUpdate) };
      if (table === "belt_achievements") return { upsert: mockBeltAchievementUpsert };
      return { upsert: mockBlackBeltUpsert };
    },
  })),
}));

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { sendLevelUpPush, sendBlackBeltAchievedPush } from "@/lib/push";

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
    not: () => self,
    update: () => self,
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(result).then(res, rej),
  };
  return self;
}

const defaultSession = { subject: "math", user_id: "user-1", ended_at: null };
const defaultQuestion = { answer: "4", explanation: "2+2=4", level: 5 };
const defaultLevel = { xp: 100, level: 5 };

function makeSupabase({
  session = { data: defaultSession as unknown },
  question = { data: defaultQuestion as unknown },
  subjectLevel = { data: defaultLevel as unknown },
  existingAnswer = { data: null as unknown },
  recordUpdate = { error: null as unknown },
  levelUpsert = { error: null as unknown },
  sessionAnsweredCount = 19,
  sessionCorrectCount = 0,
  streakRows = null as unknown,
} = {}) {
  // subject_levels/session_questions writes now go through the admin client
  // (see 050/051_lock_down_*_writes.sql) — feed the same per-test overrides
  // to the module-level admin mock state.
  adminLevelUpsert = levelUpsert;
  adminRecordUpdate = recordUpdate;

  let countCallIndex = 0;
  return {
    rpc: vi.fn((fn: string) => {
      if (fn === "get_question_detail") return chain(question);
      return chain({ data: null });
    }),
    from: vi.fn((table: string) => {
      if (table === "game_sessions") return chain(session);
      if (table === "subject_levels") return {
        select: () => chain(subjectLevel),
      };
      if (table === "session_questions") {
        return {
          select: (_cols: string, opts?: { count: string; head: boolean }) => {
            if (opts?.head) {
              // Count query — first call returns answered count, second returns correct count
              const isFirstCall = countCallIndex === 0;
              countCallIndex++;
              const countResult = isFirstCall
                ? { count: sessionAnsweredCount }
                : { count: sessionCorrectCount };
              return chain(countResult);
            }
            // Non-head select is shared: getAnswerRecord resolves via .single()
            // (existingAnswer), getCurrentStreak resolves via await ({ data: streakRows }).
            const self: Record<string, unknown> = {
              eq: () => self,
              is: () => self,
              not: () => self,
              order: () => self,
              single: () => Promise.resolve(existingAnswer),
              then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
                Promise.resolve({ data: streakRows }).then(res, rej),
            };
            return self;
          },
        };
      }
    }),
  };
}

const routeParams = { params: Promise.resolve({ id: "sess-1" }) };

beforeEach(() => {
  vi.mocked(getUser).mockResolvedValue({ id: "user-1" } as ReturnType<typeof getUser> extends Promise<infer T> ? T : never);
  vi.mocked(createClient).mockResolvedValue(makeSupabase() as unknown as Awaited<ReturnType<typeof createClient>>);
  vi.mocked(sendLevelUpPush).mockClear();
  vi.mocked(sendBlackBeltAchievedPush).mockClear();
  mockBlackBeltUpsert.mockClear();
  mockBeltAchievementUpsert.mockClear();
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

  it("accepts an answer_alternatives match as correct", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        question: { data: { ...defaultQuestion, answer: "cat", answer_alternatives: ["dog"] } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "dog" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
  });

  it("rejects an answer matching neither the primary answer nor any alternative", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        question: { data: { ...defaultQuestion, answer: "cat", answer_alternatives: ["dog"] } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "bird" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(false);
  });

  it("correct answer earns 10 XP and returns firstAttemptsAnswered", async () => {
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.xpEarned).toBe(10);
    expect(data.firstAttemptsAnswered).toBe(19);
    expect(data.levelComplete).toBe(false);
    expect(data.leveledUp).toBe(false);
    expect(sendLevelUpPush).not.toHaveBeenCalled();
  });

  it("5-answer correct streak applies the 1.5× multiplier (15 XP)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        streakRows: Array(5).fill({ correct: true }),
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.xpEarned).toBe(15);
  });

  it("10-answer correct streak applies the 2× multiplier (20 XP)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        streakRows: Array(10).fill({ correct: true }),
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(20);
  });

  it("a wrong answer mid-run resets the streak to base XP (10 XP)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        // newest-first: only 2 correct before a wrong answer breaks the run
        streakRows: [{ correct: true }, { correct: true }, { correct: false }, { correct: true }],
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(10);
  });

  it("wrong answer earns 0 XP and does not level up", async () => {
    const res = await POST(postReq({ questionId: "q-1", answer: "wrong" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(false);
    expect(data.xpEarned).toBe(0);
    expect(data.leveledUp).toBe(false);
  });

  it("all 20 answered with 80%+ correct triggers level up with 35 XP total", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.leveledUp).toBe(true);
    expect(data.xpEarned).toBe(35); // 10 base + 25 bonus
    expect(data.newLevel).toBe(6);
    expect(data.levelComplete).toBe(true);
    expect(sendLevelUpPush).toHaveBeenCalledWith("user-1", "math", 6);
  });

  it("leveling up from 90 to 91 records a black_belt_achievements row and pushes", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        subjectLevel: { data: { xp: 100, level: 90 } },
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.newLevel).toBe(91);
    expect(mockBlackBeltUpsert).toHaveBeenCalledWith(
      { user_id: "user-1", subject: "math" },
      { onConflict: "user_id,subject", ignoreDuplicates: true }
    );
    expect(sendBlackBeltAchievedPush).toHaveBeenCalledWith("user-1", "math");
  });

  it("leveling up below the Black Belt boundary does not record a black_belt_achievements row", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.leveledUp).toBe(true);
    expect(mockBlackBeltUpsert).not.toHaveBeenCalled();
    expect(sendBlackBeltAchievedPush).not.toHaveBeenCalled();
  });

  it("crossing a belt boundary (level 10 to 11) records a belt_achievements row", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        subjectLevel: { data: { xp: 100, level: 10 } },
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.newLevel).toBe(11);
    expect(mockBeltAchievementUpsert).toHaveBeenCalledWith(
      { user_id: "user-1", subject: "math", belt_index: 1 },
      { onConflict: "user_id,subject,belt_index", ignoreDuplicates: true }
    );
  });

  it("leveling up within the same belt (level 5 to 6) does not record a belt_achievements row", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.leveledUp).toBe(true);
    expect(data.newLevel).toBe(6);
    expect(mockBeltAchievementUpsert).not.toHaveBeenCalled();
  });

  it("crossing into Black Belt (level 90 to 91) also records a belt_achievements row", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        subjectLevel: { data: { xp: 100, level: 90 } },
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.newLevel).toBe(91);
    expect(mockBeltAchievementUpsert).toHaveBeenCalledWith(
      { user_id: "user-1", subject: "math", belt_index: 9 },
      { onConflict: "user_id,subject,belt_index", ignoreDuplicates: true }
    );
  });

  it("all 20 answered with less than 70% correct does not level up", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        sessionAnsweredCount: 20,
        sessionCorrectCount: 13, // 65% — below threshold
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.leveledUp).toBe(false);
    expect(data.levelComplete).toBe(true);
    expect(data.newLevel).toBe(5); // unchanged
    expect(sendLevelUpPush).not.toHaveBeenCalled();
  });

  it("replay guard returns the stored result with xpEarned 0 for an already-correct answer", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        // Submits a now-wrong answer to prove this is a genuine replay (stored
        // result wins) and not just a coincidentally-correct re-grade.
        existingAnswer: { data: { answered_at: "2024-01-01T00:00:00Z", correct: true } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "wrong" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(0);
    expect(data.correct).toBe(true);
  });

  it("a requeue-after-wrong retry is re-graded against the new submission, not replayed as Incorrect", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        existingAnswer: { data: { answered_at: "2024-01-01T00:00:00Z", correct: false } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.xpEarned).toBe(0); // re-graded, but still no XP on a retry
  });

  it("a requeue-after-wrong retry that's wrong again stays Incorrect", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        existingAnswer: { data: { answered_at: "2024-01-01T00:00:00Z", correct: false } },
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "wrong" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(false);
    expect(data.xpEarned).toBe(0);
  });

  it("a corrected retry can still trigger level-up once it pushes the correct count over threshold", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        existingAnswer: { data: { answered_at: "2024-01-01T00:00:00Z", correct: false } },
        sessionAnsweredCount: 20,
        sessionCorrectCount: 16, // the retry's own row already counted correct here
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    const { data } = await res.json();
    expect(data.correct).toBe(true);
    expect(data.leveledUp).toBe(true);
    expect(data.xpEarned).toBe(25); // no base XP on retry, only the level-up bonus
  });

  it("double_xp power-up doubles XP on a boss question (5th first attempt)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ sessionAnsweredCount: 15 }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4", powerUp: "double_xp" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(20); // 10 base × 2
  });

  it("double_xp power-up is ignored on a non-boss question", async () => {
    // default sessionAnsweredCount (19) is not a multiple of CHUNK_SIZE
    const res = await POST(postReq({ questionId: "q-1", answer: "4", powerUp: "double_xp" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(10);
  });

  it("double_xp stacks with the streak multiplier on a boss question", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        sessionAnsweredCount: 15,
        streakRows: Array(5).fill({ correct: true }), // 1.5× streak multiplier
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4", powerUp: "double_xp" }), routeParams);
    const { data } = await res.json();
    expect(data.xpEarned).toBe(30); // 10 × 1.5 × 2
  });

  it("returns 500 when recording the answer fails", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ recordUpdate: { error: { message: "constraint violation" } } }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", answer: "4" }), routeParams);
    expect(res.status).toBe(500);
  });
});

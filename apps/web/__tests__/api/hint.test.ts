import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/sessions/[id]/hint/route";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/delegate-server", () => ({ resolveDelegateChild: vi.fn().mockResolvedValue(null) }));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: vi.fn((fn: () => void) => fn()) };
});
vi.mock("@/lib/supabase-admin", () => ({
  createAdminClient: vi.fn(() => ({ from: () => ({ update: () => ({ eq: vi.fn() }) }) })),
}));
vi.mock("@/lib/ai", () => ({
  getAnthropicClient: vi.fn(() => ({
    messages: { create: vi.fn().mockResolvedValue({ content: [{ type: "text", text: "a hint" }] }) },
  })),
  AI_MODEL: "test-model",
}));

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";

function postReq(body: Record<string, unknown>) {
  return new Request("http://localhost/api/sessions/sess-1/hint", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function chain(result: unknown) {
  const self: Record<string, unknown> = {
    select: () => self,
    eq: () => self,
    is: () => self,
    not: () => self,
    single: () => Promise.resolve(result),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve(result).then(res, rej),
  };
  return self;
}

const defaultSession = { subject: "math", user_id: "user-1", ended_at: null };
const defaultQuestion = {
  prompt: "2+2?",
  options: ["3", "4", "5", "6"],
  answer: "4",
  explanation: null,
  hint: null,
  level: 5,
};

function makeSupabase({
  session = { data: defaultSession as unknown },
  question = { data: defaultQuestion as unknown },
  answeredCount = 4,
  hintsDisabled = false,
} = {}) {
  return {
    rpc: vi.fn((fn: string) => {
      if (fn === "get_question_detail") return chain(question);
      return chain({ data: null });
    }),
    from: vi.fn((table: string) => {
      if (table === "game_sessions") return chain(session);
      if (table === "users") return chain({ data: { hints_disabled: hintsDisabled } });
      if (table === "session_questions") {
        return {
          select: (_cols: string, opts?: { count: string; head: boolean }) => {
            if (opts?.head) return chain({ count: answeredCount });
            return chain({ data: null });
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
});

describe("POST /api/sessions/[id]/hint — eliminate", () => {
  it("returns a wrong option on a boss question (5th first attempt)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ answeredCount: 4 }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", type: "eliminate" }), routeParams);
    const { data } = await res.json();
    expect(data.eliminateOption).not.toBeNull();
    expect(data.eliminateOption).not.toBe("4"); // never the correct answer
  });

  it("returns null on a non-boss question, even if eliminate is requested", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ answeredCount: 3 }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", type: "eliminate" }), routeParams);
    const { data } = await res.json();
    expect(data.eliminateOption).toBeNull();
  });

  it("does not call the AI hint generator for an eliminate request", async () => {
    const { getAnthropicClient } = await import("@/lib/ai");
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ answeredCount: 4 }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    await POST(postReq({ questionId: "q-1", type: "eliminate" }), routeParams);
    expect(getAnthropicClient).not.toHaveBeenCalled();
  });
});

describe("POST /api/sessions/[id]/hint — hint", () => {
  it("returns a cached hint when hints are enabled", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({
        question: { data: { ...defaultQuestion, hint: "Think about doubling." } },
        hintsDisabled: false,
      }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", type: "hint" }), routeParams);
    const { data } = await res.json();
    expect(data.hint).toBe("Think about doubling.");
  });

  it("returns 403 and does not call the AI hint generator when hints are disabled", async () => {
    const { getAnthropicClient } = await import("@/lib/ai");
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ hintsDisabled: true }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", type: "hint" }), routeParams);
    const json = await res.json();
    expect(res.status).toBe(403);
    expect(json.data).toBeNull();
    expect(getAnthropicClient).not.toHaveBeenCalled();
  });

  it("does not block the eliminate power-up when hints are disabled", async () => {
    vi.mocked(createClient).mockResolvedValue(
      makeSupabase({ hintsDisabled: true, answeredCount: 4 }) as unknown as Awaited<ReturnType<typeof createClient>>
    );
    const res = await POST(postReq({ questionId: "q-1", type: "eliminate" }), routeParams);
    const { data } = await res.json();
    expect(data.eliminateOption).not.toBeNull();
  });
});

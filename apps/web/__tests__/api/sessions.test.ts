import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "@/app/api/sessions/route";

vi.mock("@/lib/api-auth", () => ({ authRequest: vi.fn() }));
vi.mock("@/lib/queries/subject-levels", () => ({ getSubjectLevel: vi.fn() }));
vi.mock("@/lib/queries/users", () => ({ getEntitlement: vi.fn(), getHintsDisabled: vi.fn() }));
vi.mock("@/lib/queries/sessions", () => ({
  getOpenSession: vi.fn(),
  getUnansweredSessionQuestions: vi.fn(),
  closeSession: vi.fn(),
  createSession: vi.fn(),
  insertSessionQuestions: vi.fn(),
  getLastCompletedSession: vi.fn(),
  getWrongQuestionsFromSession: vi.fn(),
}));
vi.mock("@/lib/queries/answers", () => ({ countCorrectInSession: vi.fn() }));
vi.mock("@/lib/questions", () => ({ selectAdaptiveQuestions: vi.fn() }));
vi.mock("@/lib/ai-questions", () => ({ generateRemedialQuestions: vi.fn() }));

import { authRequest } from "@/lib/api-auth";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { getEntitlement, getHintsDisabled } from "@/lib/queries/users";
import {
  getOpenSession,
  createSession,
  insertSessionQuestions,
  getLastCompletedSession,
} from "@/lib/queries/sessions";
import { selectAdaptiveQuestions } from "@/lib/questions";

const dummyQuestion = { id: "q-1", subject: "math", level: 1, type: "multiple-choice", prompt: "2+2?", options: ["4"] };

function postReq(body: Record<string, unknown>) {
  return new Request("http://localhost/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.mocked(authRequest).mockResolvedValue({ userId: "user-1", supabase: {} } as unknown as Awaited<ReturnType<typeof authRequest>>);
  vi.mocked(getOpenSession).mockResolvedValue(null);
  vi.mocked(getLastCompletedSession).mockResolvedValue(null);
  vi.mocked(selectAdaptiveQuestions).mockResolvedValue([dummyQuestion] as unknown as Awaited<ReturnType<typeof selectAdaptiveQuestions>>);
  vi.mocked(createSession).mockResolvedValue({ id: "sess-1" } as unknown as Awaited<ReturnType<typeof createSession>>);
  vi.mocked(insertSessionQuestions).mockResolvedValue(undefined as unknown as Awaited<ReturnType<typeof insertSessionQuestions>>);
  vi.mocked(getHintsDisabled).mockResolvedValue(false);
  // These tests exercise the paywall gate itself — enable the Production
  // kill-switch (lib/entitlements.ts) so canAccessLevel behaves as it will
  // once billing launches, rather than its disabled-by-default state.
  vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/sessions — entitlement gate", () => {
  it("returns 402 PAYWALL_REQUIRED for a free user beyond the free level cap", async () => {
    vi.mocked(getSubjectLevel).mockResolvedValue({ level: 3, xp: 0 } as unknown as Awaited<ReturnType<typeof getSubjectLevel>>);
    vi.mocked(getEntitlement).mockResolvedValue({
      entitlementStatus: "free", trialEndsAt: null, gracePeriodEndsAt: null, currentPeriodEndsAt: null,
    });

    const res = await POST(postReq({ subject: "math" }));
    const { data, error } = await res.json();

    expect(res.status).toBe(402);
    expect(error).toBe("PAYWALL_REQUIRED");
    expect(data).toBeNull();
    expect(createSession).not.toHaveBeenCalled();
  });

  it("creates a session for a free user within the free level cap", async () => {
    vi.mocked(getSubjectLevel).mockResolvedValue({ level: 2, xp: 0 } as unknown as Awaited<ReturnType<typeof getSubjectLevel>>);
    vi.mocked(getEntitlement).mockResolvedValue({
      entitlementStatus: "free", trialEndsAt: null, gracePeriodEndsAt: null, currentPeriodEndsAt: null,
    });

    const res = await POST(postReq({ subject: "math" }));
    const { data } = await res.json();

    expect(res.status).toBe(200);
    expect(data.sessionId).toBe("sess-1");
    expect(createSession).toHaveBeenCalled();
  });

  it("creates a session for an active user beyond the free level cap", async () => {
    vi.mocked(getSubjectLevel).mockResolvedValue({ level: 3, xp: 0 } as unknown as Awaited<ReturnType<typeof getSubjectLevel>>);
    vi.mocked(getEntitlement).mockResolvedValue({
      entitlementStatus: "active", trialEndsAt: null, gracePeriodEndsAt: null, currentPeriodEndsAt: null,
    });

    const res = await POST(postReq({ subject: "math" }));
    const { data } = await res.json();

    expect(res.status).toBe(200);
    expect(data.sessionId).toBe("sess-1");
    expect(createSession).toHaveBeenCalled();
  });

  it("creates a session for a free user beyond the cap when billing is disabled (Production kill-switch)", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_ENABLED", "");
    vi.mocked(getSubjectLevel).mockResolvedValue({ level: 3, xp: 0 } as unknown as Awaited<ReturnType<typeof getSubjectLevel>>);
    vi.mocked(getEntitlement).mockResolvedValue({
      entitlementStatus: "free", trialEndsAt: null, gracePeriodEndsAt: null, currentPeriodEndsAt: null,
    });

    const res = await POST(postReq({ subject: "math" }));
    const { data } = await res.json();

    expect(res.status).toBe(200);
    expect(data.sessionId).toBe("sess-1");
    expect(createSession).toHaveBeenCalled();
  });
});

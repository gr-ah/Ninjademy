import { describe, it, expect, beforeEach, vi } from "vitest";
import { createSession, submitAnswer, endSession, NetworkError, ApiError } from "@/lib/game-api";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "test-token" } },
      }),
    },
  },
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

function jsonResponse(body: unknown, status = 200) {
  return { status, json: () => Promise.resolve(body) };
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe("error mapping", () => {
  it("maps a rejected fetch to NetworkError", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await expect(submitAnswer("s1", "q1", "A")).rejects.toBeInstanceOf(NetworkError);
  });

  it("maps an API error payload to ApiError with status", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: null, error: "Session not found" }, 404));
    const err = await submitAnswer("s1", "q1", "A").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
    expect(err.message).toBe("Session not found");
  });

  it("maps an unparseable response to ApiError", async () => {
    fetchMock.mockResolvedValue({ status: 502, json: () => Promise.reject(new Error("bad")) });
    await expect(createSession("math")).rejects.toBeInstanceOf(ApiError);
  });

  it("returns data on success", async () => {
    const data = { sessionId: "s1", questions: [], currentLevel: 1, currentXp: 0, firstAttemptsAnswered: 0 };
    fetchMock.mockResolvedValue(jsonResponse({ data, error: null }));
    await expect(createSession("math")).resolves.toEqual(data);
  });

  it("sends the bearer token", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { ok: true }, error: null }));
    await submitAnswer("s1", "q1", "A");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>)["authorization"]).toBe("Bearer test-token");
  });
});

describe("endSession", () => {
  it("swallows network failures", async () => {
    fetchMock.mockRejectedValue(new TypeError("Network request failed"));
    await expect(endSession("s1")).resolves.toBeUndefined();
  });
});

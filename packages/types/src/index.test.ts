import { describe, it, expect } from "vitest";
import type { ApiResponse, PaginatedResponse, User, Question, GameSession } from "./index";

describe("ApiResponse", () => {
  it("success shape: data present, error null", () => {
    const res: ApiResponse<User> = {
      data: { id: "1", email: "a@b.com", name: "Alice", role: "student", theme: "system", createdAt: "" },
      error: null,
    };
    expect(res.data).not.toBeNull();
    expect(res.error).toBeNull();
  });

  it("error shape: data null, error message set", () => {
    const res: ApiResponse<User> = { data: null, error: "not found" };
    expect(res.data).toBeNull();
    expect(res.error).toBe("not found");
  });
});

describe("PaginatedResponse", () => {
  it("includes pagination fields alongside ApiResponse", () => {
    const res: PaginatedResponse<Question> = {
      data: [],
      error: null,
      total: 42,
      page: 2,
      pageSize: 20,
    };
    expect(res.total).toBe(42);
    expect(res.page).toBe(2);
    expect(res.pageSize).toBe(20);
  });
});

describe("GameSession", () => {
  it("allows empty questions array on creation", () => {
    const session: GameSession = {
      id: "s1",
      userId: "u1",
      subject: "math",
      startedAt: new Date().toISOString(),
      questions: [],
    };
    expect(session.questions).toHaveLength(0);
    expect(session.endedAt).toBeUndefined();
  });
});

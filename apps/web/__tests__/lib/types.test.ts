import { describe, it, expect } from "vitest";
import type { ApiResponse, PaginatedResponse, Subject, User } from "@ninjademy/types";

describe("ApiResponse", () => {
  it("accepts data with null error", () => {
    const res: ApiResponse<User> = { data: null, error: null };
    expect(res.error).toBeNull();
  });

  it("accepts error with null data", () => {
    const res: ApiResponse<User> = { data: null, error: "not found" };
    expect(res.error).toBe("not found");
  });
});

describe("PaginatedResponse", () => {
  it("includes pagination fields", () => {
    const res: PaginatedResponse<string> = {
      data: ["a", "b"],
      error: null,
      total: 2,
      page: 1,
      pageSize: 10,
    };
    expect(res.total).toBe(2);
    expect(res.page).toBe(1);
  });
});

describe("Subject", () => {
  it("allows valid subjects", () => {
    const subjects: Subject[] = ["math", "reading", "science", "writing"];
    expect(subjects).toHaveLength(4);
  });
});

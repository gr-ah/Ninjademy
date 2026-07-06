import { describe, it, expect, vi, beforeEach } from "vitest";

const cookieGet = vi.fn();
vi.mock("next/headers", () => ({ cookies: vi.fn(() => Promise.resolve({ get: cookieGet })) }));

const single = vi.fn();
const adminFrom = vi.fn(() => ({
  select: () => ({ eq: () => ({ eq: () => ({ single }) }) }),
}));
vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn(() => ({ from: adminFrom })) }));

import { resolveDelegateChild } from "@/lib/delegate-server";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("resolveDelegateChild", () => {
  it("returns null when no delegate cookie is set", async () => {
    cookieGet.mockReturnValue(undefined);
    expect(await resolveDelegateChild("parent-1")).toBeNull();
  });

  it("returns the child id when the caller owns the child", async () => {
    cookieGet.mockReturnValue({ value: "child-9" });
    single.mockResolvedValue({ data: { id: "child-9" } });
    expect(await resolveDelegateChild("parent-1")).toBe("child-9");
  });

  it("returns null when the caller does not own the cookie's child (tampered cookie)", async () => {
    cookieGet.mockReturnValue({ value: "someone-elses-child" });
    single.mockResolvedValue({ data: null });
    expect(await resolveDelegateChild("parent-1")).toBeNull();
  });
});

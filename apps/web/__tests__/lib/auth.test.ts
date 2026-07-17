import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";

describe("getUser", () => {
  it("returns the user on a normal call", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    expect(await getUser()).toEqual({ id: "u1" });
  });

  // A stale/already-rotated refresh token after a long-idle tab makes
  // supabase.auth.getUser() throw instead of returning {error} — the same
  // failure mode middleware.ts already guards against. Regression test for
  // the crash reported on sign-out after a long idle session.
  it("returns null instead of throwing when the auth call fails", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockRejectedValue(new Error("Invalid Refresh Token: Already Used")) },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    await expect(getUser()).resolves.toBeNull();
  });
});

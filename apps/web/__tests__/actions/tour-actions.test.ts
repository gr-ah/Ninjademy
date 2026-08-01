import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn(), getProfile: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createClient } from "@/lib/supabase";
import { getUser, getProfile } from "@/lib/auth";
import { markTourComplete } from "@/app/(app)/actions";

function makeClient(update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) })) {
  return { from: vi.fn(() => ({ update })) };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getUser).mockResolvedValue({ id: "user-1" } as never);
  vi.mocked(getProfile).mockResolvedValue({ id: "user-1", completed_tours: [] } as never);
  vi.mocked(createClient).mockResolvedValue(makeClient() as never);
});

describe("markTourComplete", () => {
  it("does nothing when signed out", async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    await markTourComplete("educator-dashboard");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("appends the tour id to an empty list", async () => {
    const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    vi.mocked(createClient).mockResolvedValue(makeClient(update) as never);
    await markTourComplete("educator-dashboard");
    expect(update).toHaveBeenCalledWith({ completed_tours: ["educator-dashboard"] });
  });

  it("preserves existing tour ids and appends the new one", async () => {
    vi.mocked(getProfile).mockResolvedValue({ id: "user-1", completed_tours: ["parent-dashboard"] } as never);
    const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    vi.mocked(createClient).mockResolvedValue(makeClient(update) as never);
    await markTourComplete("educator-dashboard");
    expect(update).toHaveBeenCalledWith({ completed_tours: ["parent-dashboard", "educator-dashboard"] });
  });

  it("does not duplicate an already-completed tour id", async () => {
    vi.mocked(getProfile).mockResolvedValue({ id: "user-1", completed_tours: ["educator-dashboard"] } as never);
    const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    vi.mocked(createClient).mockResolvedValue(makeClient(update) as never);
    await markTourComplete("educator-dashboard");
    expect(update).toHaveBeenCalledWith({ completed_tours: ["educator-dashboard"] });
  });

  it("scopes the update to the signed-in user's row", async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    vi.mocked(createClient).mockResolvedValue(makeClient(update) as never);
    await markTourComplete("parent-dashboard");
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });
});

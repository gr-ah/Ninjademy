import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendLevelUpPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase-admin";

vi.mock("@/lib/supabase-admin", () => ({ createAdminClient: vi.fn() }));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const selectChain = { select: vi.fn(), eq: vi.fn() };
const deleteChain = { delete: vi.fn(), in: vi.fn() };

function makeAdmin(tokens: { token: string }[] | null, error: unknown = null) {
  selectChain.select.mockReturnValue(selectChain);
  selectChain.eq.mockResolvedValue({ data: tokens, error });
  deleteChain.delete.mockReturnValue(deleteChain);
  deleteChain.in.mockResolvedValue({ error: null });
  return {
    from: vi.fn((table: string) => {
      void table;
      return { ...selectChain, ...deleteChain };
    }),
  };
}

function pushResponse(tickets: { status: string; details?: { error?: string } }[]) {
  return { ok: true, json: () => Promise.resolve({ data: tickets }) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("sendLevelUpPush", () => {
  it("is a no-op when the user has no tokens", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin([]) as unknown as ReturnType<typeof createAdminClient>
    );
    await sendLevelUpPush("user-1", "math", 6);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends one message per token with the subject in data", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin([{ token: "tok-a" }, { token: "tok-b" }]) as unknown as ReturnType<typeof createAdminClient>
    );
    fetchMock.mockResolvedValue(pushResponse([{ status: "ok" }, { status: "ok" }]));

    await sendLevelUpPush("user-1", "math", 6);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://exp.host/--/api/v2/push/send",
      expect.objectContaining({ method: "POST" })
    );
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1].body as string);
    expect(body).toEqual([
      expect.objectContaining({ to: "tok-a", title: "Level up!", data: { subject: "math" } }),
      expect.objectContaining({ to: "tok-b", body: "You reached level 6 in math!" }),
    ]);
    expect(deleteChain.delete).not.toHaveBeenCalled();
  });

  it("prunes tokens that come back DeviceNotRegistered", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin([{ token: "tok-a" }, { token: "tok-b" }]) as unknown as ReturnType<typeof createAdminClient>
    );
    fetchMock.mockResolvedValue(
      pushResponse([
        { status: "ok" },
        { status: "error", details: { error: "DeviceNotRegistered" } },
      ])
    );

    await sendLevelUpPush("user-1", "science", 3);

    expect(deleteChain.in).toHaveBeenCalledWith("token", ["tok-b"]);
  });

  it("never throws — query errors, fetch failures, and rejections are swallowed", async () => {
    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin(null, new Error("db down")) as unknown as ReturnType<typeof createAdminClient>
    );
    await expect(sendLevelUpPush("user-1", "math", 2)).resolves.toBeUndefined();

    vi.mocked(createAdminClient).mockReturnValue(
      makeAdmin([{ token: "tok-a" }]) as unknown as ReturnType<typeof createAdminClient>
    );
    fetchMock.mockResolvedValue({ ok: false, text: () => Promise.resolve("rate limited") });
    await expect(sendLevelUpPush("user-1", "math", 2)).resolves.toBeUndefined();

    fetchMock.mockRejectedValue(new Error("network"));
    await expect(sendLevelUpPush("user-1", "math", 2)).resolves.toBeUndefined();
  });
});

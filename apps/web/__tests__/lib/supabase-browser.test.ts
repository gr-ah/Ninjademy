import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateBrowserClient = vi.fn().mockReturnValue({ auth: {} });

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: mockCreateBrowserClient,
}));

describe("supabase-browser client", () => {
  beforeEach(() => mockCreateBrowserClient.mockClear());

  it("creates a client with env vars", async () => {
    process.env["NEXT_PUBLIC_SUPABASE_URL"] = "https://test.supabase.co";
    process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] = "test-key";

    const { createClient } = await import("@/lib/supabase-browser");
    createClient();

    expect(mockCreateBrowserClient).toHaveBeenCalledWith(
      "https://test.supabase.co",
      "test-key"
    );
  });
});

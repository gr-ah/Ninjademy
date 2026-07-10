// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));

import { createServerClient } from "@supabase/ssr";

function req(pathname: string) {
  return new NextRequest(`http://localhost${pathname}`);
}

type CookieEntry = { name: string; value: string; options: unknown };
type SSROpts = { cookies: { setAll: (c: CookieEntry[]) => void } };

function mockGetUser(user: object | null) {
  vi.mocked(createServerClient).mockImplementation(() => ({
    auth: { getUser: () => Promise.resolve({ data: { user }, error: null }) },
  }) as unknown as ReturnType<typeof createServerClient>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser({ id: "user-1" }); // default: authenticated
});

// ── unauthenticated ────────────────────────────────────────────────────────

describe("unauthenticated user", () => {
  beforeEach(() => mockGetUser(null));

  it("redirects /dashboard to /", async () => {
    const res = await middleware(req("/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/");
  });

  it("redirects /play/math to /", async () => {
    const res = await middleware(req("/play/math"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/");
  });

  it("redirects /subject/math to /", async () => {
    const res = await middleware(req("/subject/math"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/");
  });

  it("allows / through", async () => {
    const res = await middleware(req("/"));
    expect(res.status).toBe(200);
  });

  it("allows /auth/callback through", async () => {
    const res = await middleware(req("/auth/callback"));
    expect(res.status).toBe(200);
  });

  it("passes /api routes through — they self-auth and return JSON 401s", async () => {
    const res = await middleware(req("/api/sessions"));
    expect(res.status).toBe(200);
  });

  it.each(["/about", "/terms", "/privacy", "/refund-policy"])(
    "allows %s through",
    async (pathname) => {
      const res = await middleware(req(pathname));
      expect(res.status).toBe(200);
    }
  );
});

// ── authenticated ──────────────────────────────────────────────────────────

describe("authenticated user", () => {
  it("redirects / to /dashboard", async () => {
    const res = await middleware(req("/"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/dashboard");
  });

  it("allows /dashboard through", async () => {
    const res = await middleware(req("/dashboard"));
    expect(res.status).toBe(200);
  });

  it("allows /play/math through", async () => {
    const res = await middleware(req("/play/math"));
    expect(res.status).toBe(200);
  });

  it("allows /subject/math through", async () => {
    const res = await middleware(req("/subject/math"));
    expect(res.status).toBe(200);
  });
});

// ── error handling ─────────────────────────────────────────────────────────

it("treats getUser() network errors as unauthenticated", async () => {
  vi.mocked(createServerClient).mockImplementation(() => ({
    auth: { getUser: () => { throw new Error("fetch failed"); } },
  }) as unknown as ReturnType<typeof createServerClient>);

  const res = await middleware(req("/dashboard"));
  expect(res.status).toBe(307);
  expect(res.headers.get("location")).toBe("http://localhost/");
});

it("survives createServerClient() itself throwing (e.g. a missing/malformed Supabase env var) instead of crashing the whole request", async () => {
  vi.mocked(createServerClient).mockImplementation(() => {
    throw new Error("Invalid supabaseUrl");
  });

  const publicRes = await middleware(req("/"));
  expect(publicRes.status).toBe(200);

  const protectedRes = await middleware(req("/dashboard"));
  expect(protectedRes.status).toBe(307);
  expect(protectedRes.headers.get("location")).toBe("http://localhost/");
});

// ── cookie forwarding ──────────────────────────────────────────────────────

it("forwards cookies refreshed during getUser() onto the redirect response", async () => {
  vi.mocked(createServerClient).mockImplementation((_u, _k, opts: unknown) => ({
    auth: {
      getUser: () => {
        (opts as SSROpts).cookies.setAll([
          { name: "sb-refresh", value: "new-token", options: { httpOnly: true } },
        ]);
        return Promise.resolve({ data: { user: null }, error: null });
      },
    },
  }) as unknown as ReturnType<typeof createServerClient>);

  const res = await middleware(req("/dashboard"));
  expect(res.status).toBe(307);
  expect(res.cookies.get("sb-refresh")?.value).toBe("new-token");
});

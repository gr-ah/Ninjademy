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

type Aal = { currentLevel: string; nextLevel: string };
const AAL1: Aal = { currentLevel: "aal1", nextLevel: "aal1" }; // no MFA enrolled
const NEEDS_STEP_UP: Aal = { currentLevel: "aal1", nextLevel: "aal2" }; // enrolled, not yet verified this session
const AAL2: Aal = { currentLevel: "aal2", nextLevel: "aal2" }; // enrolled and verified this session

function mockGetUser(user: object | null, aal: Aal = AAL1) {
  vi.mocked(createServerClient).mockImplementation(() => ({
    auth: {
      getUser: () => Promise.resolve({ data: { user }, error: null }),
      mfa: {
        getAuthenticatorAssuranceLevel: () => Promise.resolve({ data: aal, error: null }),
      },
    },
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

// ── MFA step-up ────────────────────────────────────────────────────────────

describe("authenticated user needing MFA step-up", () => {
  beforeEach(() => mockGetUser({ id: "user-1" }, NEEDS_STEP_UP));

  it("redirects /dashboard to /mfa-verify with a next param", async () => {
    const res = await middleware(req("/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/mfa-verify?next=%2Fdashboard");
  });

  it("redirects /parent/settings to /mfa-verify with a next param", async () => {
    const res = await middleware(req("/parent/settings"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/mfa-verify?next=%2Fparent%2Fsettings");
  });

  it("allows /mfa-verify itself through, not a redirect loop", async () => {
    const res = await middleware(req("/mfa-verify"));
    expect(res.status).toBe(200);
  });

  it.each(["/about", "/terms", "/privacy", "/refund-policy", "/auth/callback"])(
    "allows public path %s through without redirecting to /mfa-verify",
    async (pathname) => {
      const res = await middleware(req(pathname));
      expect(res.status).toBe(200);
    }
  );

  it("passes /api routes through unredirected — they self-check", async () => {
    const res = await middleware(req("/api/sessions"));
    expect(res.status).toBe(200);
  });
});

describe("authenticated user already at aal2", () => {
  beforeEach(() => mockGetUser({ id: "user-1" }, AAL2));

  it("allows /dashboard through", async () => {
    const res = await middleware(req("/dashboard"));
    expect(res.status).toBe(200);
  });
});

it("fails open (no redirect) when getAuthenticatorAssuranceLevel() throws", async () => {
  vi.mocked(createServerClient).mockImplementation(() => ({
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "user-1" } }, error: null }),
      mfa: {
        getAuthenticatorAssuranceLevel: () => { throw new Error("boom"); },
      },
    },
  }) as unknown as ReturnType<typeof createServerClient>);

  const res = await middleware(req("/dashboard"));
  expect(res.status).toBe(200);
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

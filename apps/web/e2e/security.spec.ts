// Security headers (next.config.ts) and robots.txt (PR #168)
import { test, expect } from "@playwright/test";

// These responses are global — headers come from next.config.ts and robots.txt
// is a single static file, so they're identical across device and auth state.
// Run only on chromium; the authenticated mobile project adds a redundant
// Supabase round-trip (middleware getUser) and a flake vector with no coverage gain.
test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name === "mobile",
    "Global response — covered by the chromium project"
  );
});

test.describe("Security headers", () => {
  test("X-Content-Type-Options: nosniff is set", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("X-Frame-Options: DENY is set", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
  });

  test("Referrer-Policy: strict-origin-when-cross-origin is set", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });
});

test.describe("robots.txt", () => {
  test("is served and disallows /api/ and /play/", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.ok()).toBe(true);
    const body = await res.text();
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain("Disallow: /play/");
    expect(body).toContain("Allow: /sign-in");
  });
});

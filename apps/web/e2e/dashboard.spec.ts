import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE, AUTH_STATE_FILE_PARENT } from "./global-setup";

// ── Unauthenticated ──────────────────────────────────────────────────────────

test.describe("Dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /dashboard to /", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL("/");
  });

  test("redirects /parent/dashboard to /", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await expect(page).toHaveURL("/");
  });
});

// ── Student role ─────────────────────────────────────────────────────────────
// Uses the student test user (TEST_USER_EMAIL, role=student).
// These tests must never mutate the user's role — that would corrupt CI state.

test.describe("Student dashboard", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  // Auth cookies are Supabase sessions tied to the chromium test user; webkit
  // handles them inconsistently on CI (slow cold connections → / redirect).
  // Dashboard content is server-rendered — no browser-specific behavior to cover.
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run student dashboard tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("stays on /dashboard — not redirected to /parent/dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
    // Must remain on /dashboard, not /parent/dashboard
    await expect(page).not.toHaveURL(/\/parent\/dashboard/);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("shows all five subjects", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
    for (const subject of ["math", "reading", "science", "writing", "coding"]) {
      await expect(page.getByText(subject, { exact: false }).first()).toBeVisible();
    }
  });

  test("shows belt and level for each subject", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
    await expect(page.getByText(/Belt/).first()).toBeVisible();
  });

  test("visiting /parent/dashboard shows role-gate upgrade prompt", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 8000 });
    await expect(
      page.getByRole("button", { name: "Set up parent account" })
    ).toBeVisible({ timeout: 8000 });
    // Should not show parent nav — student hasn't upgraded
    await expect(page.getByRole("link", { name: "Overview" })).not.toBeVisible();
  });

  test("role-gate banner lists all four feature bullets", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 8000 });
    await expect(page.getByText("Parent Dashboard")).toBeVisible();
    await expect(page.getByText(/View subject levels/)).toBeVisible();
    await expect(page.getByText(/session history/i)).toBeVisible();
    await expect(page.getByText(/Pause accounts/i)).toBeVisible();
    await expect(page.getByText(/Weekly email/i)).toBeVisible();
  });
});

// ── Parent role ──────────────────────────────────────────────────────────────
// Uses the parent test user (TEST_USER_EMAIL_PARENT, role=parent).
// Kept in this file because role-routing from /dashboard is the focus.

test.describe("Parent role routing", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run parent role-routing tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("visiting /dashboard redirects to /parent/dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/parent\/dashboard/);
  });

  test("/parent/dashboard shows parent nav — not role-gate banner", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 8000 });
    // Scoped to the nav: the dashboard body also renders a "+ Add child" link
    // to the same route, which an unscoped "Add child" matches too.
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Add child" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Settings" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Set up parent account" })
    ).not.toBeVisible();
  });
});

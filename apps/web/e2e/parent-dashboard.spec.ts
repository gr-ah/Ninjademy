// Parent dashboard E2E — requires TEST_USER_EMAIL_PARENT secret in CI
import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_PARENT } from "./global-setup";

// ── Unauthenticated ──────────────────────────────────────────────────────────

test.describe("Parent dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /parent/dashboard to /sign-in", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });

  test("redirects /parent/children/new to /sign-in", async ({ page }) => {
    await page.goto("/parent/children/new");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });

  test("redirects /parent/settings to /sign-in", async ({ page }) => {
    await page.goto("/parent/settings");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 10000 });
  });
});

// ── Authenticated as parent ──────────────────────────────────────────────────
// All tests here use the dedicated parent test user (TEST_USER_EMAIL_PARENT,
// role=parent). Role is guaranteed by global-setup — never mutated during tests.

test.describe("Parent dashboard (authenticated as parent)", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run parent-role tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  // Overview ─────────────────────────────────────────────────────────────────

  test("shows nav: Overview, Add child, Settings", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add child" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  });

  test("shows Add first child CTA when no children", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasNoChildren = await page.getByText("No children yet").isVisible().catch(() => false);
    if (!hasNoChildren) { test.skip(); return; }

    await expect(page.getByRole("link", { name: "Add first child" })).toBeVisible();
  });

  test("shows subject grid and session history when children exist", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasChildren = await page.getByText("No children yet").isVisible()
      .then((v) => !v)
      .catch(() => false);
    if (!hasChildren) { test.skip(); return; }

    for (const subject of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      await expect(page.getByText(subject).first()).toBeVisible();
    }
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
    await expect(page.getByText("Session History (last 30 days)")).toBeVisible();
    await expect(page.getByText("Weekly Accuracy")).toBeVisible();
  });

  test("shows Edit child link and + Add child link when children exist", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const hasChildren = await page.getByText("No children yet").isVisible()
      .then((v) => !v)
      .catch(() => false);
    if (!hasChildren) { test.skip(); return; }

    await expect(page.getByRole("link", { name: /Edit .+/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Add child" })).toBeVisible();
  });

  // Add child ────────────────────────────────────────────────────────────────

  test("/parent/children/new shows create-child form", async ({ page }) => {
    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });
    await expect(page.getByLabel("Name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  });

  test("/parent/children/new: empty submission does not navigate away", async ({ page }) => {
    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/parent\/children\/new/);
  });

  // Edit child ───────────────────────────────────────────────────────────────

  test("/parent/children/[invalid-id] redirects to /parent/dashboard", async ({ page }) => {
    await page.goto("/parent/children/00000000-0000-0000-0000-000000000000");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await expect(page).toHaveURL(/\/parent\/dashboard/);
  });

  // Settings ─────────────────────────────────────────────────────────────────

  test("/parent/settings shows name, email, and password forms", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.waitForURL(/\/parent\/settings/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: "Account settings" })).toBeVisible();
    await expect(page.getByText("Display name")).toBeVisible();
    await expect(page.getByText("Email address")).toBeVisible();
    await expect(page.getByText("New password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update password" })).toBeVisible();
  });

  test("/parent/settings Settings nav link navigates correctly", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });
    await page.getByRole("link", { name: "Settings" }).click();
    await page.waitForURL(/\/parent\/settings/, { timeout: 8000 });
    await expect(page).toHaveURL(/\/parent\/settings/);
  });
});

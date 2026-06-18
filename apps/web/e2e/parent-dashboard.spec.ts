import { test, expect } from "@playwright/test";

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
});

// ── Authenticated ────────────────────────────────────────────────────────────

test.describe("Parent dashboard (authenticated)", () => {
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("renders without error — shows role-gate banner or parent dashboard", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    // Either the upgrade prompt (non-parent) or the parent nav must be visible
    const upgradeBtn = page.getByRole("button", { name: "Set up parent account" });
    const parentNav  = page.getByRole("link",   { name: "Overview" });
    await expect(upgradeBtn.or(parentNav)).toBeVisible({ timeout: 8000 });
  });

  test("role-gate banner: shows heading and all feature bullets", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const isRoleGate = await page
      .getByRole("button", { name: "Set up parent account" })
      .isVisible()
      .catch(() => false);
    if (!isRoleGate) { test.skip(); return; }

    await expect(page.getByText("Parent Dashboard")).toBeVisible();
    await expect(page.getByText(/View subject levels/)).toBeVisible();
    await expect(page.getByText(/session history/i)).toBeVisible();
    await expect(page.getByText(/Pause accounts/i)).toBeVisible();
    await expect(page.getByText(/Weekly email/i)).toBeVisible();
  });

  test("role-gate banner: clicking upgrade promotes user and shows parent nav", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const isRoleGate = await page
      .getByRole("button", { name: "Set up parent account" })
      .isVisible()
      .catch(() => false);
    if (!isRoleGate) { test.skip(); return; }

    await page.getByRole("button", { name: "Set up parent account" }).click();
    // After upgrade the page revalidates — parent nav should appear
    await expect(page.getByRole("link", { name: "Overview" })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("link", { name: "Add child" })).toBeVisible();
  });

  test("parent dashboard: shows nav links and child CTA when no children exist", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    // Skip if still showing role-gate
    const isParent = await page.getByRole("link", { name: "Overview" }).isVisible().catch(() => false);
    if (!isParent) { test.skip(); return; }

    await expect(page.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Add child" })).toBeVisible();

    // If no children yet, the page shows the Add first child CTA
    const noChildren = await page.getByText("No children yet").isVisible().catch(() => false);
    if (noChildren) {
      await expect(page.getByRole("link", { name: "Add first child" })).toBeVisible();
    }
  });

  test("parent dashboard: shows subject grid and session history for selected child", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const isParent = await page.getByRole("link", { name: "Overview" }).isVisible().catch(() => false);
    if (!isParent) { test.skip(); return; }

    const hasChildren = await page.getByText("No children yet").isVisible()
      .then((v) => !v)
      .catch(() => false);
    if (!hasChildren) { test.skip(); return; }

    // Subject level grid headings
    for (const subject of ["Math", "Reading", "Science", "Writing"]) {
      await expect(page.getByText(subject).first()).toBeVisible();
    }
    await expect(page.getByText(/Lv \d+/).first()).toBeVisible();
    await expect(page.getByText("Session History (last 30 days)")).toBeVisible();
    await expect(page.getByText("Weekly Accuracy")).toBeVisible();
  });

  test("/parent/children/new: shows create-child form when authenticated as parent", async ({ page }) => {
    // Navigate via the parent dashboard first to confirm parent role
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const isParent = await page.getByRole("link", { name: "Add child" }).isVisible().catch(() => false);
    if (!isParent) { test.skip(); return; }

    await page.getByRole("link", { name: "Add child" }).click();
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });

    await expect(page.getByLabel("Name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
  });

  test("/parent/children/new: shows validation for empty submission", async ({ page }) => {
    await page.goto("/parent/dashboard");
    await page.waitForURL(/\/parent\/dashboard/, { timeout: 10000 });

    const isParent = await page.getByRole("link", { name: "Add child" }).isVisible().catch(() => false);
    if (!isParent) { test.skip(); return; }

    await page.goto("/parent/children/new");
    await page.waitForURL(/\/parent\/children\/new/, { timeout: 10000 });

    await page.getByRole("button", { name: "Create account" }).click();
    // Browser native validation prevents submission — Name field should be focused/invalid
    const nameInput = page.getByLabel("Name");
    await expect(nameInput).toBeVisible();
    // Page should not have navigated away
    await expect(page).toHaveURL(/\/parent\/children\/new/);
  });
});

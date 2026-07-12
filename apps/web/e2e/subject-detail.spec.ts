import { test, expect } from "@playwright/test";

// ── unauthenticated ────────────────────────────────────────────────────────

test.describe("Subject detail page (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /subject/math to / for unauthenticated users", async ({ page }) => {
    await page.goto("/subject/math");
    await expect(page).toHaveURL("/");
  });

  test("redirects unknown subject to / for unauthenticated users", async ({ page }) => {
    await page.goto("/subject/invalid");
    await expect(page).toHaveURL("/");
  });
});

// ── authenticated ──────────────────────────────────────────────────────────

test.describe("Subject detail page (authenticated)", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    (!process.env["TEST_USER_EMAIL"] && !process.env["TEST_USER_EMAIL_MOBILE"]) || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL / TEST_USER_EMAIL_MOBILE and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );
  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("dashboard subject tile links to /subject/<subject>, not /play/<subject>", async ({ page }) => {
    await page.goto("/dashboard");
    const mathTile = page.getByRole("link", { name: /Math/ }).first();
    await expect(mathTile).toHaveAttribute("href", "/subject/math");
  });

  test("shows the belt banner, belt path, and a training CTA", async ({ page }) => {
    await page.goto("/subject/math");
    // Belt banner is static text (not a button) — only the current belt shows.
    // Exact match: the detail card below also renders "White Belt · Grade K",
    // which would otherwise ambiguously match a substring search too.
    // The test account is reset to level 1 (White Belt) every CI run.
    await expect(page.getByText("White Belt", { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /White Belt, current/ })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /^(Start training|Continue training)$/ })
    ).toBeVisible();
  });

  test("tapping a belt node shows its curriculum blurb", async ({ page }) => {
    await page.goto("/subject/math");
    // Tap Yellow Belt (locked, not current) to verify tap-to-preview works.
    await page.getByRole("button", { name: /Yellow Belt, locked/ }).click();
    await expect(page.getByText(/Grade G1/)).toBeVisible();
    await expect(page.getByText(/Locked/)).toBeVisible();
  });

  test("the training CTA navigates into /play/<subject>", async ({ page }) => {
    await page.goto("/subject/math");
    await page.getByRole("link", { name: /^(Start training|Continue training)$/ }).click();
    await expect(page).toHaveURL(/\/play\/math/, { timeout: 10000 });
  });
});

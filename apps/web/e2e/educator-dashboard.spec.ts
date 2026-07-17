import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_EDUCATOR } from "./global-setup";

// Requires a class id, not any segment — /educator/classes/new would match a
// permissive [^/]+ and pass before the redirect fires. See educator-bulk-import.
const CLASS_URL = /\/educator\/classes\/[0-9a-f-]{36}$/;

test.describe("Educator dashboard (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects /educator/dashboard to /", async ({ page }) => {
    await page.goto("/educator/dashboard");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });

  test("redirects /educator/settings to /", async ({ page }) => {
    await page.goto("/educator/settings");
    await expect(page).toHaveURL("/", { timeout: 10000 });
  });
});

test.describe("Educator dashboard", () => {
  test.use({ storageState: AUTH_STATE_FILE_EDUCATOR });
  test.skip(
    !process.env["TEST_USER_EMAIL_EDUCATOR"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_EDUCATOR and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("shows the fixture school name and nav on the dashboard", async ({ page }) => {
    await page.goto("/educator/dashboard");
    await expect(page.getByText("E2E Test School")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("link", { name: "Add students" })).toBeVisible();
  });

  test("creating a class shows it on the dashboard and the class page", async ({ page }) => {
    const className = `E2E Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: className })).toBeVisible();

    await page.goto("/educator/dashboard");
    await expect(page.getByText(className)).toBeVisible();
  });

  test("single-add creates a student and shows generated credentials", async ({ page }) => {
    const className = `E2E Single-Add Class ${Date.now()}`;
    await page.goto("/educator/classes/new");
    await page.getByLabel("Class name").fill(className);
    await page.getByRole("button", { name: "Create class" }).click();
    await expect(page).toHaveURL(CLASS_URL, { timeout: 10000 });

    await page.getByLabel("Name").fill(`E2E Student ${Date.now()}`);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Student account created.")).toBeVisible({ timeout: 10000 });
    // Scoped to the credentials panel: once the roster refreshes it lists the
    // student just created, and the table's column header is "Username" too.
    const credentials = page.locator("div").filter({ hasText: "Student account created." }).last();
    await expect(credentials.getByText("Username")).toBeVisible();
    await expect(credentials.getByText("Temporary password")).toBeVisible();
  });
});

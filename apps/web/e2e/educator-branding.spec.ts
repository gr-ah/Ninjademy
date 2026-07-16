import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_EDUCATOR, AUTH_STATE_FILE_PARENT } from "./global-setup";

test.describe("Educator branding scoping", () => {
  test.use({ storageState: AUTH_STATE_FILE_EDUCATOR });
  test.skip(
    !process.env["TEST_USER_EMAIL_EDUCATOR"] ||
      !process.env["TEST_USER_EMAIL_PARENT"] ||
      !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_EDUCATOR, TEST_USER_EMAIL_PARENT, and SUPABASE_SERVICE_ROLE_KEY to run these tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("an accent color applies inside /educator/* and never leaks to another role's session", async ({
    page,
    browser,
  }) => {
    const testColor = "#ff6b6b";

    await page.goto("/educator/settings");
    await page.getByPlaceholder("#4ade80").fill(testColor);
    await page.getByRole("button", { name: "Save branding" }).click();
    await expect(page.getByText("Branding updated.")).toBeVisible({ timeout: 10000 });

    await page.goto("/educator/dashboard");
    const scopedValue = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="educator-branding-scope"]');
      return el ? getComputedStyle(el).getPropertyValue("--color-brand-400").trim() : null;
    });
    expect(scopedValue).toBe(testColor);

    // Regression-proof "scoped, not global": a completely different signed-in
    // session (a parent, in its own browser context) must never see this
    // school's accent color on its own dashboard.
    const parentContext = await browser.newContext({ storageState: AUTH_STATE_FILE_PARENT });
    const parentPage = await parentContext.newPage();
    await parentPage.goto("/parent/dashboard");
    const leaked = await parentPage.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--color-brand-400").trim()
    );
    expect(leaked).not.toBe(testColor);
    await parentContext.close();

    // Restore the default so repeated CI runs don't drift the fixture school's branding.
    await page.goto("/educator/settings");
    await page.getByPlaceholder("#4ade80").fill("");
    await page.getByRole("button", { name: "Save branding" }).click();
    await expect(page.getByText("Branding updated.")).toBeVisible({ timeout: 10000 });
  });
});

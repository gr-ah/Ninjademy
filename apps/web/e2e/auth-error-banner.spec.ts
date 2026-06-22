import { test, expect } from "@playwright/test";

// AuthErrorBanner reads error_code + error_description from the URL hash client-side
// and calls history.replaceState to clean the hash. All tests run unauthenticated.
test.describe("Auth error banner", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("shows expired link message for otp_expired error code", async ({ page }) => {
    await page.goto("/sign-in#error_code=otp_expired&error_description=Token+has+expired");
    await expect(
      page.getByText("That link has expired. Request a new one below.")
    ).toBeVisible({ timeout: 10000 });
  });

  test("shows access denied message for access_denied error code", async ({ page }) => {
    await page.goto("/sign-in#error_code=access_denied&error_description=Access+denied");
    await expect(
      page.getByText("Sign-in link was denied or already used. Request a new one below.")
    ).toBeVisible({ timeout: 10000 });
  });

  test("shows raw description for unknown error code", async ({ page }) => {
    await page.goto("/sign-in#error_code=unknown_code&error_description=Something+broke");
    await expect(page.getByText("Something broke")).toBeVisible({ timeout: 10000 });
  });

  test("cleans hash from URL after banner renders", async ({ page }) => {
    await page.goto("/sign-in#error_code=otp_expired&error_description=Token+has+expired");
    // Wait for the banner to render before checking the URL (replaceState fires in the same effect)
    await expect(
      page.getByText("That link has expired. Request a new one below.")
    ).toBeVisible({ timeout: 10000 });
    expect(page.url()).not.toContain("#");
  });

  test("shows no banner when there are no hash params", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByText("That link has expired")).not.toBeVisible();
    await expect(page.getByText("Sign-in link was denied")).not.toBeVisible();
  });
});

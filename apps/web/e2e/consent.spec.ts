import { test, expect } from "@playwright/test";

test.describe("Parental consent (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  // The consent page resolves the token via the service-role admin client, so it
  // can't render without the key (matches the other privileged specs).
  test.skip(
    !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set SUPABASE_SERVICE_ROLE_KEY to run the consent page test"
  );

  test("an invalid token shows an error and is not redirected to /", async ({ page }) => {
    await page.goto("/consent/not-a-real-token");
    // The /consent route is public so an unauthenticated parent can reach it.
    await expect(page).toHaveURL(/\/consent\/not-a-real-token/);
    await expect(page.getByText("This link is invalid.")).toBeVisible();
  });
});

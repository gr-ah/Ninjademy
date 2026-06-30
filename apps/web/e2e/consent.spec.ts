import { test, expect } from "@playwright/test";

test.describe("Parental consent (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("an invalid token shows an error and is not redirected to /", async ({ page }) => {
    await page.goto("/consent/not-a-real-token");
    // The /consent route is public so an unauthenticated parent can reach it.
    await expect(page).toHaveURL(/\/consent\/not-a-real-token/);
    await expect(page.getByText("This link is invalid.")).toBeVisible();
  });
});

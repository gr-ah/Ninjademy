import { test, expect } from "@playwright/test";

test.describe("Educator co-teacher invite (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  // The invite page resolves the token via the service-role admin client, so
  // it can't render without the key (matches consent.spec.ts's posture).
  test.skip(
    !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set SUPABASE_SERVICE_ROLE_KEY to run the educator invite page test"
  );

  test("an invalid token shows an error and is not redirected to /", async ({ page }) => {
    await page.goto("/educator-invite/not-a-real-token");
    // /educator-invite is public so an invited co-teacher can reach it signed out.
    await expect(page).toHaveURL(/\/educator-invite\/not-a-real-token/);
    await expect(page.getByText("This invite link is invalid.")).toBeVisible();
  });
});

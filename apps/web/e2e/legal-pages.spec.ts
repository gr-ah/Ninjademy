import { test, expect } from "@playwright/test";

test.describe("Legal pages", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const [path, heading] of [
    ["/about", "About Us"],
    ["/terms", "Terms and Conditions"],
    ["/privacy", "Privacy Policy"],
    ["/refund-policy", "Refund Policy"],
  ] as const) {
    test(`${path} is reachable while signed out`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    });
  }

  test("landing page footer links to all legal pages", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
    await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    await expect(page.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    await expect(page.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", "/refund-policy");
  });
});

import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

// ── Unauthenticated: no-flash default ────────────────────────────────────────
// The root layout sets the `dark` class server-side unless a `theme` cookie
// says otherwise — there's no OS-following "system" option, so the class is
// independent of prefers-color-scheme.

test.describe("Theme — default (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("with no theme cookie, defaults to the dark class regardless of OS preference", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
  });
});

// ── Authenticated: the switch updates <html> and persists across reload ──────
// Uses the student test user; the kid dashboard hosts a theme switch. We reset
// the preference back to Dark at the end so CI state isn't mutated.

test.describe("Theme — toggle persistence", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run theme persistence tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test.afterEach(async ({ page }) => {
    // Restore the default so other specs and CI runs start from a clean state.
    await page.goto("/dashboard");
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect
      .poll(async () => {
        const c = await page.context().cookies("http://localhost:3000");
        return c.find((x) => x.name === "theme")?.value;
      })
      .toBe("dark");
  });

  test("selecting Dark applies the class and survives a reload", async ({ page, context }) => {
    await page.goto("/dashboard");

    const group = page.getByRole("radiogroup", { name: "Color theme" });
    await expect(group).toBeVisible();

    await group.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Wait for the cookie the server action writes, then reload (server-rendered).
    await expect
      .poll(async () => {
        const c = await context.cookies("http://localhost:3000");
        return c.find((x) => x.name === "theme")?.value;
      })
      .toBe("dark");

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Switching to Light repaints without a reload.
    await group.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveClass(/light/);
  });
});

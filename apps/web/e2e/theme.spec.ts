import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE } from "./global-setup";

// ── Unauthenticated: no-flash script follows the OS color scheme ─────────────
// The root layout emits a blocking inline script that sets the theme class on
// <html> from the `theme` cookie, falling back to prefers-color-scheme.

test.describe("Theme — system (unauthenticated)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("dark OS preference applies the dark class", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("light OS preference applies the light class", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/light/);
  });
});

// ── Authenticated: the switch updates <html> and persists across reload ──────
// Uses the student test user; the kid dashboard hosts a theme switch. We reset
// the preference back to System at the end so CI state isn't mutated.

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
    await page.getByRole("radio", { name: "System" }).click();
    await expect
      .poll(async () => {
        const c = await page.context().cookies("http://localhost:3000");
        return c.find((x) => x.name === "theme")?.value;
      })
      .toBe("system");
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

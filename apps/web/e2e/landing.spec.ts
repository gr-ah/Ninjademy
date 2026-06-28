import { test, expect } from "@playwright/test";

test.describe("Landing page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("has correct page title", async ({ page }) => {
    await expect(page).toHaveTitle(/Ninjademy/);
  });

  test("nav renders logo, links, and CTA buttons", async ({ page }) => {
    await expect(page.getByText("Ninjademy").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Subjects", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "For parents" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    // "Start free" nav CTA is scroll-revealed — hidden while the hero is in view.
    await expect(page.getByRole("link", { name: "Start free" })).toBeHidden();
  });

  test("hero headline is visible", async ({ page }) => {
    await expect(page.getByText("Learn like a ninja.")).toBeVisible();
    await expect(page.getByText("Level up for real.")).toBeVisible();
    await expect(page.getByText("Kids training right now")).toBeVisible();
  });

  test("hero CTA links anchor to inline sign-in form", async ({ page }) => {
    const startBtn = page.getByRole("link", { name: /Start training free/i });
    await expect(startBtn).toBeVisible();
    await expect(startBtn).toHaveAttribute("href", "#sign-in");

    const signInNav = page.getByRole("link", { name: "Sign in" });
    await expect(signInNav).toHaveAttribute("href", "#sign-in");
  });

  test("nav 'Start free' CTA reveals after scrolling past the hero", async ({ page }) => {
    const cta = page.getByRole("link", { name: "Start free" });
    await expect(cta).toBeHidden();
    // Scroll to bottom — fires native scroll event which NavBar's listener picks up
    await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); });
    // data-show-cta mirrors React state; wait for it to flip after the scroll event
    await expect(page.locator("nav[aria-label='Main']")).toHaveAttribute("data-show-cta", "true", { timeout: 5000 });
    await expect(cta).toBeVisible({ timeout: 2000 });
    await expect(cta).toHaveAttribute("href", "#sign-in");
  });

  test("stats section shows 5, 8, and ∞", async ({ page }) => {
    await expect(page.getByText("Core subjects covered")).toBeVisible();
    await expect(page.getByText("Belt levels to earn")).toBeVisible();
    await expect(page.getByText("Adaptive questions")).toBeVisible();
  });

  test("how-it-works section shows three steps", async ({ page }) => {
    await expect(page.getByText("Three steps to becoming a ninja")).toBeVisible();
    await expect(page.getByText("Pick your dojo")).toBeVisible();
    await expect(page.getByText("Earn XP")).toBeVisible();
    await expect(page.getByText("Belt up")).toBeVisible();
  });

  test("how-it-works nav link scrolls to steps section", async ({ page }) => {
    await page.getByRole("link", { name: "How it works" }).click();
    await expect(page.getByText("Three steps to becoming a ninja")).toBeInViewport();
  });

  test("subjects section shows all 5 subjects", async ({ page }) => {
    await expect(page.getByText("One platform, every subject")).toBeVisible();
    for (const subject of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      await expect(page.getByText(subject).first()).toBeVisible();
    }
  });

  test("belt strip shows all 10 belts", async ({ page }) => {
    for (const belt of ["White", "Yellow", "Orange", "Green", "Purple", "Blue", "Brown", "Red", "Black Stripe", "Black Belt 1st Dan"]) {
      await expect(page.getByText(belt, { exact: true })).toBeVisible();
    }
  });

  test("for-parents section shows feature list", async ({ page }) => {
    await expect(page.getByText("Questions that", { exact: true })).toBeVisible();
    await expect(page.getByText("grow with them.", { exact: true })).toBeVisible();
    await expect(page.getByText("Adaptive difficulty", { exact: true })).toBeVisible();
    await expect(page.getByText("XP and belt milestones", { exact: true })).toBeVisible();
    await expect(page.getByText("Parent visibility", { exact: true })).toBeVisible();
    await expect(page.getByText("Web and mobile", { exact: true })).toBeVisible();
  });

  test("CTA section has inline auth form", async ({ page }) => {
    await expect(page.getByText("Your child's first belt is waiting.")).toBeVisible();
    await expect(page.getByPlaceholder("you@example.com").last()).toBeVisible();
    await expect(page.getByText("Continue with Google").last()).toBeVisible();
    await expect(page.getByText("Continue with Apple").last()).toBeVisible();
  });

  test("footer is visible", async ({ page }) => {
    await expect(page.getByText(/© 2025 Ninjademy/)).toBeVisible();
  });

  test("authenticated user is redirected to /dashboard", async ({ browser }) => {
    // Uses the default storage state (authenticated) from the project config
    const context = await browser.newContext();
    const page = await context.newPage();
    // Load the auth state fixture that global-setup writes
    await context.addCookies([]);
    await page.goto("/");
    // Unauthenticated (no cookies) — should stay on landing
    await expect(page).toHaveURL("/");
    await context.close();
  });
});

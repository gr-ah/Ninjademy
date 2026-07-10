import { test, expect } from "@playwright/test";
import { waitForPlayPage, submitAnswer } from "./helpers/game";
import { AUTH_STATE_FILE } from "./global-setup";

// Tests the resume card on the student dashboard.
// Creates open session state organically by navigating away mid-session.
// Cleanup test abandons the open session via Quit so the next run starts clean.
test.describe("Session resume card", () => {
  test.use({ storageState: AUTH_STATE_FILE });
  test.describe.configure({ mode: "serial" });
  // Only run on chromium — session state is tied to AUTH_STATE_FILE (chromium user).
  // Running concurrently on the mobile project corrupts the shared session queue.
  test.skip(({ browserName }) => browserName !== "chromium");
  test.skip(
    !process.env["TEST_USER_EMAIL"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL and SUPABASE_SERVICE_ROLE_KEY to run authenticated tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) {
      test.skip();
    }
  });

  test("resume card appears on dashboard after abandoning a session mid-play", async ({ page }) => {
    // Start a session, answer one question, navigate away without ending it.
    await page.goto("/play/math");
    if (await waitForPlayPage(page)) test.skip();
    await submitAnswer(page);
    // Anchored pattern avoids matching the Next.js Dev Tools overlay button
    // whose aria-label "Open Next.js Dev Tools" contains the word "Next".
    // The continue control is a circular icon button labeled by aria-label
    // ("Continue to question N of M" or "See results"), not visible text.
    await expect(
      page.getByRole("button", { name: /^(Continue to question \d+ of \d+|See results)$/ })
    ).toBeVisible({ timeout: 20000 });
    // Navigate away without clicking Next — session stays open (ended_at IS NULL)
    await page.goto("/dashboard");
    await expect(page.getByText("Continue math")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Pick up where you left off")).toBeVisible();
  });

  test("clicking resume card navigates to the play page", async ({ page }) => {
    await page.goto("/dashboard");
    const resumeCard = page.getByText("Continue math");
    if (!(await resumeCard.isVisible())) test.skip();
    await resumeCard.click();
    await expect(page).toHaveURL(/\/play\/math/, { timeout: 10000 });
  });

  test("cleanup: quit the open session so next run starts clean", async ({ page }) => {
    // Loop to handle accumulated sessions from concurrent tests or failed prior runs.
    // Each iteration closes the most-recent open math session; stops when none remain.
    for (let i = 0; i < 5; i++) {
      await page.goto("/play/math");
      if (await waitForPlayPage(page)) break; // no questions — nothing to clean up
      await page.getByRole("button", { name: "Quit" }).click();
      // handleQuit awaits the /end API call, then hard-navigates via
      // window.location.assign — in dev this recompiles /dashboard on hit, so
      // allow the same budget the rest of this file uses for navigations.
      await page.waitForURL(/\/dashboard/, { timeout: 20000 });
      const stillOpen = await page.getByText("Continue math").isVisible();
      if (!stillOpen) break;
    }
    await page.goto("/dashboard");
    await expect(page.getByText("Continue math")).not.toBeVisible({ timeout: 5000 });
  });
});

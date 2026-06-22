import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

// Waits for the play page to settle into "has questions" or "no questions" state.
// Returns true when no questions are available so callers can skip.
// Handles multiple-choice/true-false (role="radio") and fill-in (label="Your answer").
export async function waitForPlayPage(page: Page): Promise<boolean> {
  await expect(
    page.getByRole("radio").first()
      .or(page.getByLabel("Your answer"))
      .or(page.getByText("No questions available"))
  ).toBeVisible({ timeout: 10000 });
  return page.getByText("No questions available").isVisible();
}

// Selects the first available answer regardless of question type.
export async function selectAnswer(page: Page): Promise<void> {
  const radio = page.getByRole("radio").first();
  if (await radio.isVisible()) {
    await radio.click();
  } else {
    await page.getByLabel("Your answer").fill("test");
  }
}

// Drives a session to completion by clicking through all questions.
// Handles all three game phases:
//   question  → Submit button visible
//   feedback  → Next / See results visible; or "Finishing…" while the
//               end-session Supabase fetch runs after the last question
//   summary   → "Session complete" text visible
export async function completeSession(page: Page): Promise<void> {
  for (let i = 0; i < 50; i++) {
    // Wait for any known phase indicator. 60 s covers the end-session fetch on
    // slow CI runners, which can take 30+ s on a cold Supabase connection.
    await expect(
      page.getByRole("button", { name: "Submit" })
        .or(page.getByRole("button", { name: /Next|See results|Finishing/ }))
        .or(page.getByText("Session complete"))
    ).toBeVisible({ timeout: 60000 });

    if (await page.getByText("Session complete").isVisible()) return;

    if (!(await page.getByRole("button", { name: "Submit" }).isVisible())) {
      // Feedback phase — advance if Next/See results is available.
      // If "Finishing…" is the only button the end-session fetch is still
      // in flight; loop back so the 60 s wait catches "Session complete".
      const nextBtn = page.getByRole("button", { name: /Next|See results/ });
      if (await nextBtn.isVisible()) await nextBtn.click();
      continue;
    }

    await selectAnswer(page);
    await page.getByRole("button", { name: "Submit" }).click();
    // Wait for feedback phase. Include Finishing… so this doesn't time out
    // when React transitions "See results" → "Finishing…" before we check.
    await expect(
      page.getByRole("button", { name: /Next|See results|Finishing/ })
    ).toBeVisible({ timeout: 20000 });
    const afterSubmitBtn = page.getByRole("button", { name: /Next|See results/ });
    if (await afterSubmitBtn.isVisible()) await afterSubmitBtn.click();
    // If "Finishing…", the end-session fetch is running — loop back to wait.
  }
}

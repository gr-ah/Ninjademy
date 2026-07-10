import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

// Scoped to the question card's own radiogroup so it doesn't collide with the
// page's other radiogroups (e.g. the light/dark ThemeToggle, also role="radio").
function answerRadios(page: Page) {
  return page.getByRole("radiogroup", { name: "Answer options" }).getByRole("radio");
}

// Waits for the play page to settle into "has questions", "no questions", or
// "paywall" state. Returns true when there's nothing playable (no questions,
// or the shared test account leveled past the free cap and hit the paywall)
// so callers can skip. Handles multiple-choice/true-false (role="radio") and
// fill-in (label="Your answer").
export async function waitForPlayPage(page: Page): Promise<boolean> {
  await expect(
    answerRadios(page).first()
      .or(page.getByLabel("Your answer"))
      .or(page.getByText("No questions available"))
      .or(page.getByText("Great start!")) // paywall title, components/paywall/paywall-screen.tsx
  ).toBeVisible({ timeout: 10000 });
  return (
    (await page.getByText("No questions available").isVisible()) ||
    (await page.getByText("Great start!").isVisible())
  );
}

// Selects the first available answer regardless of question type.
export async function selectAnswer(page: Page): Promise<void> {
  const radio = answerRadios(page).first();
  if (await radio.isVisible()) {
    await radio.click();
  } else {
    await page.getByLabel("Your answer").fill("test");
  }
}

// Drives a session to completion by clicking through all questions.
// Handles all four game phases:
//   question  → Submit button visible
//   feedback  → the continue circle (aria-label "Continue to question N of M"
//               or "See results"); or "Finishing…" while the end-session
//               Supabase fetch runs after the last question
//   powerup   → shown before every CHUNK_SIZE-th question ("boss question") —
//               picks Double XP to proceed
//   summary   → "Session complete" text visible
//
// Anchored patterns (/^…$/) are required to avoid matching the Next.js Dev
// Tools overlay button whose aria-label "Open Next.js Dev Tools" contains
// the word "Next", causing a strict-mode violation when Submit is also visible.
const NEXT_OR_SEE_RESULTS = /^(Continue to question \d+ of \d+|See results)$/;
const NEXT_OR_SEE_RESULTS_OR_FINISHING = /^(Continue to question \d+ of \d+|See results|Finishing…)$/;

// The /answer route rejects submissions faster than MIN_ANSWER_MS (1500 ms) with
// a 429 "Answer submitted too fast". On fast CI runners the helper would submit
// under that threshold, the answer wouldn't record, and the feedback button would
// never appear. Wait out the guard (plus margin) before each submit.
const MIN_ANSWER_MS = 1700;

// Selects an answer and submits it, waiting out the timing guard first so the
// submission isn't rejected with a 429 on fast runners. Use this anywhere a
// session answer is submitted rather than clicking Submit directly.
export async function submitAnswer(page: Page): Promise<void> {
  await selectAnswer(page);
  await page.waitForTimeout(MIN_ANSWER_MS);
  await page.getByRole("button", { name: "Submit" }).click();
}

export async function completeSession(page: Page): Promise<void> {
  for (let i = 0; i < 50; i++) {
    // Wait for any known phase indicator. 60 s covers the end-session fetch on
    // slow CI runners, which can take 30+ s on a cold Supabase connection.
    await expect(
      page.getByRole("button", { name: "Submit" })
        .or(page.getByRole("button", { name: NEXT_OR_SEE_RESULTS_OR_FINISHING }))
        .or(page.getByRole("button", { name: /Double XP/ }))
        .or(page.getByText("Session complete"))
    ).toBeVisible({ timeout: 60000 });

    if (await page.getByText("Session complete").isVisible()) return;

    // Boss question — a CHUNK_SIZE-th (every 5th) first attempt in the level.
    // Always pick Double XP so every run takes the same deterministic path.
    const doubleXpBtn = page.getByRole("button", { name: /Double XP/ });
    if (await doubleXpBtn.isVisible()) {
      await doubleXpBtn.click();
      continue;
    }

    if (!(await page.getByRole("button", { name: "Submit" }).isVisible())) {
      // Feedback phase — advance if Next/See results is available.
      // If "Finishing…" is the only button, the end-session fetch is still
      // in flight; loop back so the 60 s wait catches "Session complete".
      const nextBtn = page.getByRole("button", { name: NEXT_OR_SEE_RESULTS });
      if (await nextBtn.isVisible()) await nextBtn.click();
      continue;
    }

    await submitAnswer(page);
    // Wait for feedback-phase buttons OR for Submit to reappear (which means
    // the /answer API returned an error and the component stayed in question
    // phase — it surfaces a role="alert" and reverts setSubmitting(false)).
    // Accepting Submit here prevents the 45 s hard timeout on transient errors;
    // if Submit reappears we loop back and retry the submission.
    // 45 s: the /answer Supabase round-trip can be slow on cold CI connections.
    await expect(
      page.getByRole("button", { name: NEXT_OR_SEE_RESULTS_OR_FINISHING })
        .or(page.getByRole("button", { name: "Submit" }))
    ).toBeVisible({ timeout: 45000 });
    // Feedback buttons absent → Submit reappeared → API errored; retry.
    if (!(await page.getByRole("button", { name: NEXT_OR_SEE_RESULTS_OR_FINISHING }).isVisible())) continue;
    const afterSubmitBtn = page.getByRole("button", { name: NEXT_OR_SEE_RESULTS });
    if (await afterSubmitBtn.isVisible()) await afterSubmitBtn.click();
    // If "Finishing…", the end-session fetch is running — loop back to wait.
  }
}

import { test, expect } from "@playwright/test";
import { AUTH_STATE_FILE_PARENT } from "./global-setup";
import { createHmac } from "crypto";

// RFC 4648 base32 decode (no padding requirement) — Supabase's TOTP secret
// alphabet — and RFC 6238 TOTP, so the "correct code" test doesn't depend on
// scanning a real authenticator app.
function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.replace(/=+$/, "").toUpperCase();
  let bits = "";
  for (const char of clean) {
    const val = alphabet.indexOf(char);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

// Removal re-proves possession with a second challenge/verify, so it needs a
// code the enrollment above didn't already consume. Sleeping to the next step
// boundary guarantees a different one regardless of whether GoTrue rejects
// replays — bounded by timeStepSeconds, and only paid once in this spec.
function msUntilNextTotpWindow(timeStepSeconds = 30): number {
  const stepMs = timeStepSeconds * 1000;
  return stepMs - (Date.now() % stepMs) + 500;
}

function generateTotp(secret: string, timeStepSeconds = 30, digits = 6): string {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / timeStepSeconds);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", key).update(counterBuffer).digest();
  const offset = hmac.readUInt8(hmac.length - 1) & 0xf;
  const code =
    ((hmac.readUInt8(offset) & 0x7f) << 24) |
    ((hmac.readUInt8(offset + 1) & 0xff) << 16) |
    ((hmac.readUInt8(offset + 2) & 0xff) << 8) |
    (hmac.readUInt8(offset + 3) & 0xff);
  return (code % 10 ** digits).toString().padStart(digits, "0");
}

test.describe("Parent MFA (TOTP) setup", () => {
  test.use({ storageState: AUTH_STATE_FILE_PARENT });
  // Serial: the final test enrolls a real factor and must clean it up (Remove)
  // before any other test in this file re-checks the not-enabled state.
  test.describe.configure({ mode: "serial" });
  test.skip(
    !process.env["TEST_USER_EMAIL_PARENT"] || !process.env["SUPABASE_SERVICE_ROLE_KEY"],
    "Set TEST_USER_EMAIL_PARENT and SUPABASE_SERVICE_ROLE_KEY to run MFA tests"
  );

  test.beforeEach(async ({ context }) => {
    const cookies = await context.cookies("http://localhost:3000");
    if (!cookies.some((c) => c.name.includes("-auth-token"))) test.skip();
  });

  test("shows Enable when no factor is enrolled", async ({ page }) => {
    await page.goto("/parent/settings");
    await expect(page.getByText("Not enabled.")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: "Enable" })).toBeVisible();
  });

  test("clicking Enable shows a QR code, manual secret, and code input", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.getByRole("button", { name: "Enable" }).click();
    await expect(page.getByRole("img", { name: "QR code for authenticator app setup" })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Can't scan\?/)).toBeVisible();
    await expect(page.getByPlaceholder("6-digit code")).toBeVisible();
    // Clean up the unverified factor this test created.
    await page.getByRole("button", { name: "Cancel" }).click();
  });

  test("wrong code shows an inline error and stays on the code screen", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.getByRole("button", { name: "Enable" }).click();
    await expect(page.getByPlaceholder("6-digit code")).toBeVisible({ timeout: 10000 });
    await page.getByPlaceholder("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 8000 });
    await expect(page.getByPlaceholder("6-digit code")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
  });

  test("Cancel returns to the not-enabled state", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.getByRole("button", { name: "Enable" }).click();
    await expect(page.getByPlaceholder("6-digit code")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Not enabled.")).toBeVisible({ timeout: 8000 });
  });

  test("entering the correct code completes enrollment, then Remove clears it", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.getByRole("button", { name: "Enable" }).click();
    await expect(page.getByPlaceholder("6-digit code")).toBeVisible({ timeout: 10000 });

    const secret = await page
      .locator("p", { hasText: "Can't scan?" })
      .locator(".font-mono")
      .innerText();

    await page.getByPlaceholder("6-digit code").fill(generateTotp(secret));
    await page.getByRole("button", { name: "Confirm" }).click();

    // Scoped to the Security card: the Passcode card renders its own "Remove"
    // button whenever a passcode is set, so an unscoped one is ambiguous (and
    // `exact` can't disambiguate — both are literally "Remove").
    const security = page.locator("section").filter({ hasText: "Security" });
    await expect(security.getByRole("button", { name: "Remove" })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/^Enabled/)).toBeVisible();

    // Cleanup — remove the factor so the shared test account stays reusable.
    // Leaving one enrolled strands the fixture at aal2-required, which sends
    // every other parent spec to /mfa-verify (see global-setup).
    await security.getByRole("button", { name: "Remove" }).click();
    await page.waitForTimeout(msUntilNextTotpWindow());
    await page.getByPlaceholder("6-digit code").fill(generateTotp(secret));
    await security.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Not enabled.")).toBeVisible({ timeout: 10000 });
  });
});

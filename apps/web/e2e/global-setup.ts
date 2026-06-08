import type { FullConfig } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE = path.join(__dirname, "../playwright/.auth/user.json");

// Runs once before all tests. Signs in server-side (Node) and saves the
// @supabase/ssr session cookie as Playwright storageState so authenticated
// tests can load it via test.use({ storageState: AUTH_STATE_FILE }).
export default async function globalSetup(_config: FullConfig) {
  if (!process.env.TEST_USER_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Ensure user exists with known password (only called once — no race condition)
  const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: process.env.TEST_USER_EMAIL!,
    options: { data: {} },
  });
  if (linkError || !linkData.user?.id) {
    throw new Error(`[global-setup] generateLink failed: ${linkError?.message}`);
  }
  const { error: updateError } = await supabase.auth.admin.updateUserById(linkData.user.id, {
    password: "E2e-Test_Local#1!",
    email_confirm: true,
  });
  if (updateError) {
    throw new Error(`[global-setup] updateUserById failed: ${updateError.message}`);
  }

  // Sign in at Node level — gets valid tokens without browser/router involvement
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: process.env.TEST_USER_EMAIL!,
    password: "E2e-Test_Local#1!",
  });
  if (signInError || !signInData.session) {
    throw new Error(`[global-setup] signInWithPassword failed: ${signInError?.message}`);
  }

  const session = signInData.session;
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
  // @supabase/ssr browser storage format: "base64-<base64(JSON.stringify(session))>"
  const cookieValue = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");

  const storageState = {
    cookies: [
      {
        name: `sb-${projectRef}-auth-token`,
        value: cookieValue,
        domain: "localhost",
        path: "/",
        expires: session.expires_at ?? -1,
        httpOnly: false,
        secure: false,
        sameSite: "Lax" as const,
      },
    ],
    origins: [],
  };

  fs.mkdirSync(path.dirname(AUTH_STATE_FILE), { recursive: true });
  fs.writeFileSync(AUTH_STATE_FILE, JSON.stringify(storageState, null, 2));
}

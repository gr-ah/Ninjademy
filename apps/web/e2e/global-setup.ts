import type { FullConfig } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE = path.join(__dirname, "../playwright/.auth/user.json");

// Runs once before all tests. Signs in server-side (Node) and saves the
// @supabase/ssr session cookie as Playwright storageState so authenticated
// tests can load it via test.use({ storageState: AUTH_STATE_FILE }).
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD ?? "E2e-Test_Local#1!";

export default async function globalSetup(_config: FullConfig) {
  if (!process.env.TEST_USER_EMAIL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;

  const { createClient } = await import("@supabase/supabase-js");
  const ws = await import("ws");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { realtime: { transport: ws.default as unknown as typeof WebSocket } }
  );

  // Create user with test password — no email sent. Falls back to listUsers+update if already exists.
  const { data: newUser } = await supabase.auth.admin.createUser({
    email: process.env.TEST_USER_EMAIL!,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  if (!newUser?.user) {
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (listError) throw new Error(`[global-setup] listUsers failed: ${listError.message}`);
    const existing = users.find(u => u.email === process.env.TEST_USER_EMAIL);
    if (!existing) throw new Error("[global-setup] test user not found");
    const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (updateError) throw new Error(`[global-setup] updateUserById failed: ${updateError.message}`);
  }

  // Sign in at Node level — gets valid tokens without browser/router involvement
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: process.env.TEST_USER_EMAIL!,
    password: TEST_PASSWORD,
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

import type { FullConfig } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE = path.join(__dirname, "../playwright/.auth/user.json");
export const AUTH_STATE_FILE_MOBILE = path.join(__dirname, "../playwright/.auth/user-mobile.json");

const TEST_PASSWORD = process.env.TEST_USER_PASSWORD ?? "E2e-Test_Local#1!";

async function signInAndSave(
  supabase: Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>,
  email: string,
  statePath: string
): Promise<void> {
  // Create user — falls back to listUsers+update if already exists.
  const { data: newUser } = await supabase.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  if (!newUser?.user) {
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (listError) throw new Error(`[global-setup] listUsers failed: ${listError.message}`);
    const existing = users.find((u) => u.email === email);
    if (!existing) throw new Error(`[global-setup] test user not found: ${email}`);
    const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (updateError) throw new Error(`[global-setup] updateUserById failed: ${updateError.message}`);
  }

  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password: TEST_PASSWORD,
  });
  if (signInError || !signInData.session) {
    throw new Error(`[global-setup] signInWithPassword failed for ${email}: ${signInError?.message}`);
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

  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(storageState, null, 2));
}

export default async function globalSetup(_config: FullConfig) {
  // Ensure both auth state files always exist so Playwright never crashes on a
  // missing storageState path. Real credentials below will overwrite these.
  for (const statePath of [AUTH_STATE_FILE, AUTH_STATE_FILE_MOBILE]) {
    if (!fs.existsSync(statePath)) {
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      fs.writeFileSync(statePath, JSON.stringify({ cookies: [], origins: [] }, null, 2));
    }
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;

  const { createClient } = await import("@supabase/supabase-js");
  const ws = await import("ws");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { realtime: { transport: ws.default as unknown as typeof WebSocket } }
  );

  if (process.env.TEST_USER_EMAIL) {
    await signInAndSave(supabase, process.env.TEST_USER_EMAIL, AUTH_STATE_FILE);
  }
  if (process.env.TEST_USER_EMAIL_MOBILE) {
    await signInAndSave(supabase, process.env.TEST_USER_EMAIL_MOBILE, AUTH_STATE_FILE_MOBILE);
  }
}

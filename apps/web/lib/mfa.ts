import type { SupabaseClient } from "@supabase/supabase-js";

// Without generated Supabase DB types, any is required to accept all client
// variants (SSR request-scoped, middleware, browser) — same pattern as
// lib/queries/users.ts's DBClient.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuthClient = SupabaseClient<any, any>;

// nextLevel is forced to "aal2" by Supabase whenever the session's user has a
// verified TOTP factor, regardless of what level the session actually
// authenticated at — so a mismatch against currentLevel is exactly "has MFA,
// hasn't stepped up this session yet". A user with no factors always has
// nextLevel === currentLevel, so this is false for them.
export async function needsMfaStepUp(supabase: AuthClient): Promise<boolean> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!data && data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "./supabase-admin";
import { getUser } from "./auth";
import { createClient } from "./supabase";
import { resolveDelegateChild } from "./delegate-server";
import type { SupabaseClient } from "@supabase/supabase-js";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

interface AuthedRequest {
  userId: string;
  supabase: DBClient;
}

/**
 * Authenticates an API route request from either:
 * - Cookie-based session (web client)
 * - Authorization: Bearer <supabase_jwt> (mobile client)
 *
 * Returns { userId, supabase } or null if unauthenticated.
 * The supabase client is scoped to the authenticated user (RLS applies).
 */
export async function authRequest(req: Request): Promise<AuthedRequest | null> {
  const authHeader = req.headers.get("Authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    // Validate the token via the admin client (single lightweight call)
    const admin = createAdminClient();
    const { data: { user }, error } = await admin.auth.getUser(token);
    if (error || !user) return null;
    // Build a user-scoped client that passes the JWT to Supabase (RLS applies)
    const supabase = createSupabaseClient(
      process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
      process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]!,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );
    return { userId: user.id, supabase };
  }

  // Fall back to cookie auth for web
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return null;
  return { userId: user.id, supabase };
}

/**
 * Like authRequest, but resolves delegate mode: when a parent plays as a child
 * (web cookie session + delegate cookie), gameplay must target the child's rows.
 * Mobile (Bearer) children authenticate directly, so delegate never applies there.
 * Use this for session gameplay routes (answer / hint / end), not parent routes.
 */
export async function authGameplayRequest(req: Request): Promise<AuthedRequest | null> {
  const auth = await authRequest(req);
  if (!auth) return null;
  if (req.headers.get("Authorization")?.startsWith("Bearer ")) return auth;
  const childId = await resolveDelegateChild(auth.userId);
  if (!childId) return auth;
  return { userId: childId, supabase: createAdminClient() };
}

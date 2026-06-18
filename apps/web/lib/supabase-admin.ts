import { createClient } from "@supabase/supabase-js";

// Server-only. Bypasses RLS entirely. Use only for privileged operations
// (e.g., creating child accounts, setting parent_id after trigger fires).
export function createAdminClient() {
  return createClient(
    process.env["NEXT_PUBLIC_SUPABASE_URL"]!,
    process.env["SUPABASE_SERVICE_ROLE_KEY"]!
  );
}

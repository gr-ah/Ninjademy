import { cache } from "react";
import { createClient } from "./supabase";

export type UserProfile = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  paused: boolean;
  parent_id: string | null;
  theme: "system" | "light" | "dark";
  birth_month: number | null;
  birth_year: number | null;
  created_at: string;
};

// React.cache() deduplicates calls within a single server render tree,
// so layout + page both calling getUser() results in one network round-trip.
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
});

export const getProfile = cache(async (): Promise<UserProfile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, name, role, paused, parent_id, theme, birth_month, birth_year, created_at")
    .eq("id", user.id)
    .single();
  // PGRST116 = no matching row — a legitimate "no profile yet", return null.
  // Any other error (missing column after a not-yet-applied migration, RLS, etc.)
  // must surface: collapsing it to null makes every authed page redirect to "/",
  // which the middleware bounces back to /dashboard — an infinite redirect loop.
  if (error && error.code !== "PGRST116") {
    throw new Error(`getProfile failed for ${user.id}: ${error.message}`);
  }
  return (data as UserProfile | null) ?? null;
});

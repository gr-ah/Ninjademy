import { cache } from "react";
import { createClient } from "./supabase";

// React.cache() deduplicates calls within a single server render tree,
// so layout + page both calling getUser() results in one network round-trip.
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
});

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("users")
    .select("id, email, name, role, paused, parent_id, created_at")
    .eq("id", user.id)
    .single();
  return data ?? null;
});

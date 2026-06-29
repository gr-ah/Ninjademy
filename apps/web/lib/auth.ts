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
  const { data } = await supabase
    .from("users")
    .select("id, email, name, role, paused, parent_id, theme, created_at")
    .eq("id", user.id)
    .single();
  return (data as UserProfile | null) ?? null;
});

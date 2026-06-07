"use server";

import { createClient } from "@/lib/supabase";
import { getUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}

export async function abandonSession(sessionId: string) {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return;
  await supabase
    .from("game_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .is("ended_at", null);
  revalidatePath("/dashboard");
}

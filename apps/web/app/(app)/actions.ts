"use server";

import { createClient } from "@/lib/supabase";
import { getUser, getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { ThemePreference } from "@ninjademy/types";
import type { TourId } from "@/lib/tours/types";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function updateTheme(theme: ThemePreference) {
  const cookieStore = await cookies();
  cookieStore.set("theme", theme, { path: "/", maxAge: 31536000, sameSite: "lax" });
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase.from("users").update({ theme }).eq("id", user.id);
}

export async function markTourComplete(tourId: TourId) {
  const user = await getUser();
  if (!user) return;
  const profile = await getProfile();
  const next = Array.from(new Set([...(profile?.completed_tours ?? []), tourId]));
  const supabase = await createClient();
  await supabase.from("users").update({ completed_tours: next }).eq("id", user.id);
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

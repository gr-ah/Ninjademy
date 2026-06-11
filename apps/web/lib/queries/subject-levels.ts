import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@kol/types";

export async function getSubjectLevel(
  supabase: SupabaseClient,
  userId: string,
  subject: Subject
) {
  const { data } = await supabase
    .from("subject_levels")
    .select("level, xp, consecutive_correct")
    .eq("user_id", userId)
    .eq("subject", subject)
    .single();
  return data;
}

export async function getAllSubjectLevels(
  supabase: SupabaseClient,
  userId: string
) {
  const { data } = await supabase
    .from("subject_levels")
    .select("subject, level, xp")
    .eq("user_id", userId);
  return data ?? [];
}

export async function upsertSubjectLevel(
  supabase: SupabaseClient,
  userId: string,
  subject: Subject,
  level: number,
  xp: number,
  consecutiveCorrect: number
) {
  const { error } = await supabase
    .from("subject_levels")
    .upsert(
      { user_id: userId, subject, level, xp, consecutive_correct: consecutiveCorrect },
      { onConflict: "user_id,subject" }
    );
  return { error };
}

export async function resetSubjectLevel(
  supabase: SupabaseClient,
  userId: string,
  subject: Subject
) {
  const { error } = await supabase
    .from("subject_levels")
    .update({ level: 1, xp: 0, consecutive_correct: 0 })
    .eq("user_id", userId)
    .eq("subject", subject);
  return { error };
}

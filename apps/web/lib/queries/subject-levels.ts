import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type SubjectLevelData = { level: number; xp: number };
type SubjectLevelRow = { subject: string; level: number; xp: number };

export async function getSubjectLevel(
  supabase: DBClient,
  userId: string,
  subject: Subject
): Promise<SubjectLevelData | null> {
  const { data } = await supabase
    .from("subject_levels")
    .select("level, xp")
    .eq("user_id", userId)
    .eq("subject", subject)
    .single();
  return data as SubjectLevelData | null;
}

export async function getAllSubjectLevels(
  supabase: DBClient,
  userId: string
): Promise<SubjectLevelRow[]> {
  const { data } = await supabase
    .from("subject_levels")
    .select("subject, level, xp")
    .eq("user_id", userId);
  return (data ?? []) as SubjectLevelRow[];
}

export async function upsertSubjectLevel(
  supabase: DBClient,
  userId: string,
  subject: Subject,
  level: number,
  xp: number
) {
  const { error } = await supabase
    .from("subject_levels")
    .upsert(
      { user_id: userId, subject, level, xp },
      { onConflict: "user_id,subject" }
    );
  return { error };
}

export async function resetSubjectLevel(
  supabase: DBClient,
  userId: string,
  subject: Subject,
  targetLevel: number = 1
) {
  const { error } = await supabase
    .from("subject_levels")
    .update({ level: targetLevel, xp: 0 })
    .eq("user_id", userId)
    .eq("subject", subject);
  return { error };
}

export async function logSubjectLevelReset(
  supabase: DBClient,
  userId: string,
  subject: Subject,
  previousLevel: number,
  targetLevel: number
) {
  const { error } = await supabase.from("subject_level_resets").insert({
    user_id: userId,
    subject,
    previous_level: previousLevel,
    target_level: targetLevel,
  });
  return { error };
}

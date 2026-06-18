import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@ninjademy/types";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type SubjectLevelData = { level: number; xp: number; consecutive_correct: number };
type SubjectLevelRow = { subject: string; level: number; xp: number };

export async function getSubjectLevel(
  supabase: DBClient,
  userId: string,
  subject: Subject
): Promise<SubjectLevelData | null> {
  const { data } = await supabase
    .from("subject_levels")
    .select("level, xp, consecutive_correct")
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
  supabase: DBClient,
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

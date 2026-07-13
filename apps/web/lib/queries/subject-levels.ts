import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@ninjademy/types";
import { createAdminClient } from "@/lib/supabase-admin";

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

// level/xp are only ever written by server code that already computed the
// value — direct client writes are locked out (see
// 050_lock_down_subject_levels_writes.sql). Callers must verify ownership
// (self, or verifyChildOwnership for a parent) before calling.
export async function upsertSubjectLevel(
  userId: string,
  subject: Subject,
  level: number,
  xp: number
) {
  const { error } = await createAdminClient()
    .from("subject_levels")
    .upsert(
      { user_id: userId, subject, level, xp },
      { onConflict: "user_id,subject" }
    );
  return { error };
}

export async function resetSubjectLevel(
  userId: string,
  subject: Subject,
  targetLevel: number = 1
) {
  const { error } = await createAdminClient()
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

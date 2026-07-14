import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "@ninjademy/types";
import { BELTS } from "@/lib/belts";
import type { CertificateProps } from "@/components/certificate/certificate";

// Without generated Supabase DB types, any is required to accept all client variants
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DBClient = SupabaseClient<any, any>;

type BeltAchievementRow = { id: string; subject: Subject; belt_index: number; achieved_at: string };

function toCertificateProps(row: BeltAchievementRow, studentName: string): CertificateProps {
  return {
    id: row.id,
    studentName,
    subject: row.subject,
    belt: BELTS[row.belt_index]!,
    dateEarned: row.achieved_at.slice(0, 10),
  };
}

// Caller must verify ownership (verifyChildOwnership) before calling — same
// convention as upsertSubjectLevel. Uses the caller-scoped client so RLS
// ("own rows" / "parent can read children") does the actual enforcement;
// this is defense-in-depth, not the only guard.
export async function getCertificatesForChild(
  supabase: DBClient,
  childId: string,
  studentName: string
): Promise<CertificateProps[]> {
  const { data } = await supabase
    .from("belt_achievements")
    .select("id, subject, belt_index, achieved_at")
    .eq("user_id", childId)
    .order("achieved_at", { ascending: false });
  return ((data ?? []) as BeltAchievementRow[]).map((row) => toCertificateProps(row, studentName));
}

// Admin-only: every certificate for every given student, in one query.
// belt_achievements is capped at 5 subjects x 10 belts = 50 rows/student, so
// preloading all of them up front (like getAllUsers()) scales with student
// count rather than activity volume.
export async function getAllCertificatesByStudent(
  admin: DBClient,
  studentIds: string[]
): Promise<Map<string, BeltAchievementRow[]>> {
  if (!studentIds.length) return new Map();
  const { data } = (await admin
    .from("belt_achievements")
    .select("id, user_id, subject, belt_index, achieved_at")
    .in("user_id", studentIds)
    .order("achieved_at", { ascending: false })) as {
    data: (BeltAchievementRow & { user_id: string })[] | null;
  };

  const byStudent = new Map<string, BeltAchievementRow[]>();
  for (const row of data ?? []) {
    const list = byStudent.get(row.user_id) ?? [];
    list.push(row);
    byStudent.set(row.user_id, list);
  }
  return byStudent;
}

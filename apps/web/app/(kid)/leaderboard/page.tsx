import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { LeaderboardPeriod, Subject } from "@ninjademy/types";
import { getEffectiveProfile } from "@/lib/delegate";
import { getLeaderboard, getMyLeaderboardRank } from "@/lib/queries/leaderboard";
import { LeaderboardTabs } from "@/components/kid/leaderboard-tabs";
import { LeaderboardTable } from "@/components/kid/leaderboard-table";

const VALID_PERIODS: LeaderboardPeriod[] = ["week", "month", "all"];
const VALID_SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; subject?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/");

  const { effectiveProfile } = await getEffectiveProfile(profile);

  const params = await searchParams;
  const period: LeaderboardPeriod = VALID_PERIODS.includes(params.period as LeaderboardPeriod)
    ? (params.period as LeaderboardPeriod)
    : "week";
  const subject: Subject | null = VALID_SUBJECTS.includes(params.subject as Subject)
    ? (params.subject as Subject)
    : null;

  const supabase = await createClient();
  const [entries, myRank] = await Promise.all([
    getLeaderboard(supabase, period, subject),
    getMyLeaderboardRank(supabase, period, subject),
  ]);

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 16px 32px" }}>
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <Link
          href="/dashboard"
          style={{ fontSize: 12, color: "var(--color-kid-text-tertiary)", textDecoration: "none" }}
        >
          ‹ Back
        </Link>
        <p style={{ fontWeight: 800, fontSize: 19, marginTop: 8 }}>🏆 Leaderboard</p>
      </div>

      <LeaderboardTabs period={period} subject={subject} />

      <LeaderboardTable entries={entries} currentUserId={effectiveProfile.id} myRank={myRank} />
    </div>
  );
}

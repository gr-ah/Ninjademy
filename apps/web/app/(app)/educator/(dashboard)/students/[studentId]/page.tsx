import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { verifyStudentAccess } from "@/lib/queries/schools";
import { StudentSubjectGrid } from "@/components/educator/student-subject-grid";
import { AccuracyChart } from "@/components/parent/accuracy-chart";
import { SessionHistoryTable } from "@/components/parent/session-history-table";
import { PrivacyControls } from "@/components/parent/privacy-controls";
import { EditStudentForm } from "@/components/educator/edit-student-form";
import {
  pauseStudent,
  updateStudentLeaderboardOptOut,
  updateStudentHintsDisabled,
  resetStudentSubjectProgress,
  resetStudentSessionHistory,
} from "@/app/(app)/educator/actions";
import type {
  Subject,
  SessionSummary,
  SubjectLevelReset,
  DailyAccuracyPoint,
  WeeklyAccuracyPoint,
} from "@ninjademy/types";

const PAGE_SIZE = 20;
// Independent of the session-history table's own pagination — used only to
// size the accuracy chart's session-count badge, mirroring the parent
// dashboard's identical RECENT_SESSIONS_LIMIT.
const RECENT_SESSIONS_LIMIT = 200;

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ classId?: string; page?: string }>;
}) {
  const { studentId } = await params;
  const { classId, page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));

  const profile = await getProfile();
  if (!profile) redirect("/");

  const supabase = await createClient();
  const owns = await verifyStudentAccess(supabase, studentId, profile.id);
  if (!owns) notFound();

  type StudentRow = {
    id: string;
    name: string | null;
    paused: boolean | null;
    leaderboard_opt_out: boolean | null;
    hints_disabled: boolean | null;
  };
  const { data: studentRow } = (await supabase
    .from("users")
    .select("id, name, paused, leaderboard_opt_out, hints_disabled")
    .eq("id", studentId)
    .single()) as { data: StudentRow | null };
  if (!studentRow) notFound();

  const [{ data: levelRows }, historyResult, resetsResult, accuracyResult, recentSessionsResult] =
    await Promise.all([
      supabase.from("subject_levels").select("subject, level, xp").eq("user_id", studentId),
      supabase.rpc("get_child_session_history", {
        p_child_id: studentId,
        p_limit: PAGE_SIZE + 1,
        p_offset: (page - 1) * PAGE_SIZE,
      }),
      supabase.rpc("get_child_reset_history", {
        p_child_id: studentId,
        p_limit: PAGE_SIZE,
        p_offset: (page - 1) * PAGE_SIZE,
      }),
      supabase.rpc("get_child_daily_accuracy", { p_child_id: studentId }),
      supabase.rpc("get_child_session_history", {
        p_child_id: studentId,
        p_limit: RECENT_SESSIONS_LIMIT,
        p_offset: 0,
      }),
    ]);

  type SessionRow = {
    id: string;
    subject: string;
    started_at: string;
    ended_at: string;
    duration_seconds: number;
    question_count: number;
    correct_count: number;
  };
  type ResetRow = { id: string; subject: string; previous_level: number; target_level: number; reset_at: string };
  type AccuracyRow = { day_start: string; subject: string; accuracy: number };

  const rawSessions: SessionRow[] = (historyResult.data ?? []) as SessionRow[];
  const hasMore = rawSessions.length > PAGE_SIZE;
  const sessions: SessionSummary[] = rawSessions.slice(0, PAGE_SIZE).map((s) => ({
    id: s.id,
    subject: s.subject as Subject,
    startedAt: s.started_at,
    endedAt: s.ended_at,
    durationSeconds: s.duration_seconds ?? 0,
    questionCount: s.question_count ?? 0,
    correctCount: s.correct_count ?? 0,
    accuracy: s.question_count > 0 ? (s.correct_count ?? 0) / s.question_count : 0,
  }));

  const resets: SubjectLevelReset[] = ((resetsResult.data ?? []) as ResetRow[]).map((r) => ({
    id: r.id,
    subject: r.subject as Subject,
    previousLevel: r.previous_level,
    targetLevel: r.target_level,
    resetAt: r.reset_at,
  }));

  const chartData: DailyAccuracyPoint[] = ((accuracyResult.data ?? []) as AccuracyRow[]).map((r) => ({
    dayStart: r.day_start,
    subject: r.subject as Subject,
    accuracy: Number(r.accuracy),
  }));

  // get_child_weekly_accuracy was dropped in 029_child_daily_accuracy.sql and
  // never recreated (get_child_daily_accuracy replaced it) — the parent
  // dashboard still calls it and silently no-ops on the resulting RPC error;
  // don't perpetuate that dead call here. AccuracyChart's weeklyData prop
  // is otherwise unused today (daily granularity is what actually renders).
  const weeklyChartData: WeeklyAccuracyPoint[] = [];

  const recentSessionCount = ((recentSessionsResult.data ?? []) as SessionRow[]).length;

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-base font-semibold text-kid-text">{studentRow.name}</h1>
        {classId && (
          <Link
            href={`/educator/classes/${classId}`}
            className="text-xs text-kid-text-tertiary hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            ← Back to class
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="flex flex-col gap-5">
          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Progress</h2>
            <StudentSubjectGrid levels={levelRows ?? []} />
          </section>

          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Controls</h2>
            <PrivacyControls
              userId={studentId}
              paused={studentRow.paused ?? false}
              leaderboardOptOut={studentRow.leaderboard_opt_out ?? false}
              hintsDisabled={studentRow.hints_disabled ?? false}
              onTogglePause={pauseStudent}
              onToggleLeaderboardOptOut={updateStudentLeaderboardOptOut}
              onToggleHintsDisabled={updateStudentHintsDisabled}
              onResetSubject={resetStudentSubjectProgress}
              onResetHistory={resetStudentSessionHistory}
            />
          </section>

          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Account</h2>
            {classId ? (
              <EditStudentForm classId={classId} studentId={studentId} currentName={studentRow.name ?? ""} />
            ) : (
              <p className="text-xs text-kid-text-tertiary">Open this student from their class to manage the account.</p>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Daily Accuracy</h2>
            <AccuracyChart data={chartData} weeklyData={weeklyChartData} sessionCount={recentSessionCount} />
          </section>

          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">
              Session History (last 30 days)
            </h2>
            <SessionHistoryTable
              sessions={sessions}
              resets={resets}
              page={page}
              hasMore={hasMore}
              childId={studentId}
              extraQuery={classId ? `&classId=${classId}` : ""}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

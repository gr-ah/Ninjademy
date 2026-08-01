import { getUser, getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import Link from "next/link";
import * as React from "react";
import { ChildSelector } from "@/components/parent/child-selector";
import { SubjectLevelGrid } from "@/components/parent/subject-level-grid";
import { SessionHistoryTable } from "@/components/parent/session-history-table";
import { AccuracyChart } from "@/components/parent/accuracy-chart";
import { PrivacyControls } from "@/components/parent/privacy-controls";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import { ProductTour } from "@/components/product-tour";
import { getParentDashboardTourSteps } from "@/lib/tours/parent-dashboard";
import { markTourComplete } from "@/app/(app)/actions";
import {
  pauseChild,
  updateChildLeaderboardOptOut,
  updateChildHintsDisabled,
  resetSubjectProgress,
  resetSessionHistory,
} from "@/app/(app)/parent/actions";
import { SwitchToChildButton } from "@/components/parent/switch-to-child-button";
import { WeekSummaryStrip } from "@/components/parent/week-summary-strip";
import { AchievementBanner } from "@/components/parent/achievement-banner";
import { computeWeekSummary } from "@/lib/week-summary";
import { getCertificatesForChild } from "@/lib/queries/certificates";
import { SUBJECTS } from "@/lib/subject-config";
import type { ChildProfile, SessionSummary, SubjectLevelReset, DailyAccuracyPoint, WeeklyAccuracyPoint, Subject } from "@ninjademy/types";

const PAGE_SIZE = 20;
// Independent of the session-history table's own pagination — used only to
// compute the "this week" strip and day streak, both bounded to 30 days
// server-side by get_child_session_history regardless of this limit.
const RECENT_SESSIONS_LIMIT = 200;

export default async function ParentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ childId?: string; page?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const profile = await getProfile();
  const tourAutoStart = !profile?.completed_tours.includes("parent-dashboard");

  const { childId: selectedChildId, page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10));

  const supabase = await createClient();

  type ChildRow = { id: string; email: string | null; name: string | null; paused: boolean | null; leaderboard_opt_out: boolean | null; hints_disabled: boolean | null; created_at: string };
  const { data: childRows } = (await supabase
    .from("users")
    .select("id, email, name, paused, leaderboard_opt_out, hints_disabled, created_at")
    .eq("parent_id", user.id)
    .order("created_at", { ascending: true })) as { data: ChildRow[] | null };

  const children: ChildProfile[] = (childRows ?? []).map((c) => ({
    id: c.id,
    email: c.email ?? "",
    name: c.name ?? "",
    paused: c.paused ?? false,
    leaderboardOptOut: c.leaderboard_opt_out ?? false,
    hintsDisabled: c.hints_disabled ?? false,
    createdAt: c.created_at,
  }));

  if (!children.length) {
    return (
      <div
        className="flex flex-col gap-3 p-8 max-w-sm"
        style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20 }}
      >
        <ProductTour
          tourId="parent-dashboard"
          steps={getParentDashboardTourSteps({ hasChildren: false })}
          autoStart={tourAutoStart}
          onComplete={markTourComplete.bind(null, "parent-dashboard")}
        />
        <h1 className="text-lg font-semibold text-kid-text">No children yet</h1>
        <p className="text-sm text-kid-text-secondary">Add a child account to start monitoring their progress.</p>
        <Link
          href="/parent/children/new"
          data-tour="add-child-cta"
          className="inline-block px-4 py-2 rounded-md bg-brand-400 text-neutral-950 text-sm font-medium hover:bg-brand-300 transition-colors w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Add first child
        </Link>
      </div>
    );
  }

  const childId = (selectedChildId && children.find((c) => c.id === selectedChildId))
    ? selectedChildId
    : children[0]!.id;

  const selectedChild = children.find((c) => c.id === childId)!;

  const [{ data: levelRows }, historyResult, resetsResult, accuracyResult, weeklyAccuracyResult, recentSessionsResult, certificates] =
    await Promise.all([
      supabase
        .from("subject_levels")
        .select("subject, level, xp")
        .eq("user_id", childId),
      supabase.rpc("get_child_session_history", {
        p_child_id: childId,
        p_limit: PAGE_SIZE + 1,
        p_offset: (page - 1) * PAGE_SIZE,
      }),
      supabase.rpc("get_child_reset_history", {
        p_child_id: childId,
        p_limit: PAGE_SIZE,
        p_offset: (page - 1) * PAGE_SIZE,
      }),
      supabase.rpc("get_child_daily_accuracy", { p_child_id: childId }),
      supabase.rpc("get_child_weekly_accuracy", { p_child_id: childId }),
      supabase.rpc("get_child_session_history", {
        p_child_id: childId,
        p_limit: RECENT_SESSIONS_LIMIT,
        p_offset: 0,
      }),
      getCertificatesForChild(supabase, childId, selectedChild.name),
    ]);

  type SessionRow = { id: string; subject: string; started_at: string; ended_at: string; duration_seconds: number; question_count: number; correct_count: number };
  type ResetRow = { id: string; subject: string; previous_level: number; target_level: number; reset_at: string };
  type AccuracyRow = { day_start: string; subject: string; accuracy: number };
  type WeeklyAccuracyRow = { week_start: string; subject: string; accuracy: number };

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

  const recentSessions = (recentSessionsResult.data ?? []) as SessionRow[];
  const weekSummary = computeWeekSummary(
    recentSessions.map((s) => ({ startedAt: s.started_at, durationSeconds: s.duration_seconds ?? 0 }))
  );
  const subjectsStarted = (levelRows ?? []).filter((l: { xp: number }) => l.xp > 0).length;

  const weeklyChartData: WeeklyAccuracyPoint[] = ((weeklyAccuracyResult.data ?? []) as WeeklyAccuracyRow[]).map((r) => ({
    weekStart: r.week_start,
    subject: r.subject as Subject,
    accuracy: Number(r.accuracy),
  }));

  const latestCertificate = certificates[0];

  const chartData: DailyAccuracyPoint[] = ((accuracyResult.data ?? []) as AccuracyRow[]).map((r) => ({
    dayStart: r.day_start,
    subject: r.subject as Subject,
    accuracy: Number(r.accuracy),
  }));

  const card = {
    background: "var(--color-kid-surface)",
    border: "1px solid var(--kid-border)",
    borderRadius: 20,
    padding: 24,
  } as const;

  return (
    <div className="flex flex-col gap-8">
      <OnboardingChecklist
        storageKey="onboarding-dismissed-parent"
        title="Getting started"
        items={[
          { label: "Add your first child", href: "/parent/children/new", done: true },
          {
            label: `Explore ${selectedChild.name}'s settings & controls`,
            href: `/parent/children/${childId}`,
            done: false,
          },
        ]}
        helpHref="/parent/help"
        helpLabel="Parent help & FAQ"
      />
      <ProductTour
        tourId="parent-dashboard"
        steps={getParentDashboardTourSteps({ hasChildren: true })}
        autoStart={tourAutoStart}
        onComplete={markTourComplete.bind(null, "parent-dashboard")}
      />

      <WeekSummaryStrip
        summary={weekSummary}
        subjectsStarted={subjectsStarted}
        totalSubjects={SUBJECTS.length}
      />

      {/* Child selector + actions */}
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ background: "var(--color-kid-surface)", border: "1px solid var(--kid-border)", borderRadius: 20 }}
      >
        <React.Suspense fallback={<div className="h-8" />}>
          <ChildSelector children={children} selectedChildId={childId} />
        </React.Suspense>
        <div className="flex gap-3 items-center">
          <SwitchToChildButton childId={childId} childName={selectedChild.name} />
          <Link
            href={`/parent/children/${childId}`}
            className="text-xs text-kid-text-tertiary hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Edit
          </Link>
          <Link
            href={`/parent/children/${childId}/certificates`}
            className="text-xs text-kid-text-tertiary hover:text-kid-text-secondary transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Certificates
          </Link>
          <Link
            href="/parent/children/new"
            data-tour="add-child-link"
            className="text-xs text-brand-400 hover:text-brand-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            + Add child
          </Link>
        </div>
      </div>

      {latestCertificate && (
        <AchievementBanner
          childId={childId}
          subject={latestCertificate.subject}
          beltName={latestCertificate.belt.name}
          achievedAt={latestCertificate.dateEarned}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left column */}
        <div className="flex flex-col gap-5">
          <section data-tour="child-progress" style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">
              {selectedChild.name}&apos;s Progress
            </h2>
            <SubjectLevelGrid levels={levelRows ?? []} childId={childId} childName={selectedChild.name} />
          </section>

          <section data-tour="privacy-controls" style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">Controls</h2>
            <PrivacyControls
              userId={childId}
              paused={selectedChild.paused}
              leaderboardOptOut={selectedChild.leaderboardOptOut}
              hintsDisabled={selectedChild.hintsDisabled}
              onTogglePause={pauseChild}
              onToggleLeaderboardOptOut={updateChildLeaderboardOptOut}
              onToggleHintsDisabled={updateChildHintsDisabled}
              onResetSubject={resetSubjectProgress}
              onResetHistory={resetSessionHistory}
            />
          </section>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-5">
          <section style={card}>
            <h2 className="text-xs uppercase tracking-widest text-kid-text-tertiary mb-3">
              Daily Accuracy
            </h2>
            {/* Keyed by childId so switching children remounts the chart —
                it holds its own subject-toggle state internally, which
                otherwise wouldn't reset for the newly selected child. */}
            <AccuracyChart key={childId} data={chartData} weeklyData={weeklyChartData} sessionCount={recentSessions.length} />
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
              childId={childId}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

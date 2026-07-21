import { getProfile } from "@/lib/auth";
import { resolveGameplayUser } from "@/lib/delegate-server";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Subject } from "@ninjademy/types";
import { SessionPlayer } from "@/components/game/session-player";
import { selectAdaptiveQuestions } from "@/lib/questions";
import type { ClientQuestion } from "@/lib/questions";
import { SUBJECTS } from "@/lib/subject-config";
import { getSubjectLevel } from "@/lib/queries/subject-levels";
import { getEntitlement, getHintsDisabled } from "@/lib/queries/users";
import { getBeltDifficulty, getQuestionsPerLevel } from "@/lib/belts";
import { canAccessLevel } from "@/lib/entitlements";
import { PaywallScreen } from "@/components/paywall/paywall-screen";
import {
  getOpenSession,
  getUnansweredSessionQuestions,
  closeSession,
  createSession,
  insertSessionQuestions,
} from "@/lib/queries/sessions";

export default async function PlayPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;

  if (!SUBJECTS.includes(subject as Subject)) notFound();

  // Resolves the delegated child (admin client) in delegate mode, else the
  // authenticated user (RLS client) — so gameplay reads/writes the right account.
  const gameplay = await resolveGameplayUser();
  if (!gameplay) redirect("/");
  const { userId, supabase } = gameplay;

  // Re-check pause/school-disabled on every page render to catch client-side nav within /play/*
  const profile = await getProfile();
  if (profile?.paused || profile?.schoolDisabled || profile?.schoolPendingApproval) redirect("/dashboard");

  const [subjectLevel, openSession, hintsDisabled] = await Promise.all([
    getSubjectLevel(supabase, userId, subject as Subject),
    getOpenSession(supabase, userId, subject as Subject),
    getHintsDisabled(supabase, userId),
  ]);

  const currentLevel = subjectLevel?.level ?? 1;
  const currentXp = subjectLevel?.xp ?? 0;

  let sessionId: string;
  let questions: ClientQuestion[];
  let initialFirstAttemptsAnswered = 0;

  if (openSession) {
    questions = await getUnansweredSessionQuestions(supabase, openSession.id);
    sessionId = openSession.id;

    // All questions already answered but session not closed — close and start fresh
    if (!questions.length) {
      await closeSession(supabase, openSession.id, userId).catch(() => {});
      openSession.id = "";
    } else {
      initialFirstAttemptsAnswered = getQuestionsPerLevel(currentLevel) - questions.length;
    }
  }

  if (!openSession?.id) {
    const entitlement = await getEntitlement(supabase, userId);
    if (!canAccessLevel(entitlement, subject as Subject, currentLevel)) {
      // profile is the *authenticated* principal's own row (getProfile() resolves
      // via getUser(), not the gameplay identity) — a direct child login has
      // profile.parent_id set to their parent. In delegate mode, profile IS the
      // parent (parent_id null there), so profile.id is the correct fallback —
      // NOT userId, which is the child's gameplay id from resolveGameplayUser().
      const parentId = profile?.parent_id ?? profile?.id ?? userId;
      return (
        <PaywallScreen
          subject={subject as Subject}
          level={currentLevel}
          parentId={parentId}
          paddleCustomerId={profile?.paddle_customer_id ?? null}
        />
      );
    }

    const beltDifficulty = getBeltDifficulty(currentLevel);
    questions = await selectAdaptiveQuestions(supabase, subject as Subject, beltDifficulty, getQuestionsPerLevel(currentLevel));

    if (!questions.length) {
      return (
        <div className="max-w-xl">
          <h1 className="text-lg font-semibold mb-2 capitalize">{subject}</h1>
          <p className="text-sm text-fg-muted mb-4">
            No questions available for this subject yet. Check back soon!
          </p>
          <Link href="/dashboard" className="text-sm text-brand-400 hover:text-brand-300 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            ← Back to dashboard
          </Link>
        </div>
      );
    }

    const session = await createSession(supabase, userId, subject as Subject);

    if (!session) {
      throw new Error("Failed to create game session");
    }

    sessionId = session.id;
    initialFirstAttemptsAnswered = 0;
    await insertSessionQuestions(sessionId, questions);
  }

  return (
    <SessionPlayer
      sessionId={sessionId!}
      subject={subject as Subject}
      questions={questions!}
      initialXp={currentXp}
      initialLevel={currentLevel}
      initialFirstAttemptsAnswered={initialFirstAttemptsAnswered}
      hintsDisabled={hintsDisabled}
    />
  );
}

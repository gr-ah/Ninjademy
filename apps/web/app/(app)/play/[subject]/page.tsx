import { getUser, getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Subject } from "@kol/types";
import { SessionPlayer } from "@/components/game/session-player";
import { selectAdaptiveQuestions } from "@/lib/questions";
import type { ClientQuestion } from "@/lib/questions";
import { SUBJECTS } from "@/lib/subject-config";

export default async function PlayPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;

  if (!SUBJECTS.includes(subject as Subject)) notFound();

  const user = await getUser();
  if (!user) redirect("/sign-in");

  // Re-check pause on every page render to catch client-side nav within /play/*
  const profile = await getProfile();
  if (profile?.paused) redirect("/dashboard");

  const supabase = await createClient();

  const [{ data: subjectLevel }, { data: openSession }] = await Promise.all([
    supabase
      .from("subject_levels")
      .select("level, xp, consecutive_correct")
      .eq("user_id", user.id)
      .eq("subject", subject)
      .single(),
    supabase
      .from("game_sessions")
      .select("id")
      .eq("user_id", user.id)
      .eq("subject", subject)
      .is("ended_at", null)
      .order("started_at", { ascending: false })
      .limit(1)
      .single(),
  ]);

  const currentLevel = subjectLevel?.level ?? 1;
  const currentXp = subjectLevel?.xp ?? 0;
  const initialConsecutiveCorrect = subjectLevel?.consecutive_correct ?? 0;

  let sessionId: string;
  let questions: ClientQuestion[];

  if (openSession) {
    const { data: rows } = await supabase
      .from("session_questions")
      .select("questions!inner(id, type, prompt, options)")
      .eq("session_id", openSession.id)
      .is("answered_at", null)
      .order("position", { ascending: true, nullsFirst: false });

    questions = (rows ?? []).map(
      (r) => (r as unknown as { questions: ClientQuestion }).questions
    );
    sessionId = openSession.id;

    // All questions already answered but session not closed — close and start fresh
    if (!questions.length) {
      await supabase
        .from("game_sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", openSession.id);
      openSession.id = "";
    }
  }

  if (!openSession?.id) {
    questions = await selectAdaptiveQuestions(supabase, subject as Subject, currentLevel, 20);

    if (!questions.length) {
      return (
        <div className="max-w-xl">
          <h1 className="text-lg font-semibold mb-2 capitalize">{subject}</h1>
          <p className="text-sm text-neutral-400 mb-4">
            No questions available for this subject yet. Check back soon!
          </p>
          <Link href="/dashboard" className="text-sm text-brand-400 hover:text-brand-300">
            ← Back to dashboard
          </Link>
        </div>
      );
    }

    const { data: session, error: sessionError } = await supabase
      .from("game_sessions")
      .insert({ user_id: user.id, subject })
      .select("id")
      .single();

    if (sessionError || !session) {
      throw new Error("Failed to create game session");
    }

    sessionId = session.id;
    await supabase.from("session_questions").insert(
      questions.map((q, i) => ({
        session_id: sessionId,
        question_id: q.id,
        position: i,
      }))
    );
  }

  return (
    <SessionPlayer
      sessionId={sessionId!}
      subject={subject as Subject}
      questions={questions!}
      initialXp={currentXp}
      initialLevel={currentLevel}
      initialConsecutiveCorrect={initialConsecutiveCorrect}
    />
  );
}

import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import type { Subject, QuestionType } from "@kol/types";
import { SessionPlayer, type ClientQuestion } from "@/components/game/session-player";

const VALID_SUBJECTS: Subject[] = ["math", "reading", "science", "writing", "coding"];
const SUPPORTED_TYPES: QuestionType[] = ["multiple-choice", "true-false", "fill-in"];

export default async function PlayPage({
  params,
}: {
  params: Promise<{ subject: string }>;
}) {
  const { subject } = await params;

  if (!VALID_SUBJECTS.includes(subject as Subject)) notFound();

  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();

  const { data: subjectLevel } = await supabase
    .from("subject_levels")
    .select("level, xp")
    .eq("user_id", user.id)
    .eq("subject", subject)
    .single();

  const currentLevel = subjectLevel?.level ?? 1;
  const currentXp = subjectLevel?.xp ?? 0;

  // Fetch questions at user's level; fall back to level 1 if none found
  let { data: questions } = await supabase
    .from("questions")
    .select("id, type, prompt, options")
    .eq("subject", subject)
    .eq("level", currentLevel)
    .in("type", SUPPORTED_TYPES)
    .limit(10);

  if (!questions?.length && currentLevel > 1) {
    ({ data: questions } = await supabase
      .from("questions")
      .select("id, type, prompt, options")
      .eq("subject", subject)
      .eq("level", 1)
      .in("type", SUPPORTED_TYPES)
      .limit(10));
  }

  if (!questions?.length) {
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

  await supabase.from("session_questions").insert(
    questions.map((q) => ({
      session_id: session.id,
      question_id: q.id,
    }))
  );

  // Strip answer/explanation — these fields aren't selected, so this cast is safe
  const clientQuestions = questions as ClientQuestion[];

  return (
    <SessionPlayer
      sessionId={session.id}
      subject={subject as Subject}
      questions={clientQuestions}
      initialXp={currentXp}
      initialLevel={currentLevel}
    />
  );
}

-- AI-generated Assignments: an educator or parent picks a target (a class,
-- hand-picked students, one child, or all of their children), a subject,
-- and a topic; Claude generates one shared batch of questions; the adult
-- reviews/edits/approves that batch once; it then becomes visible to every
-- targeted student, each tracked and graded independently.
--
-- Deliberately NOT built on public.questions / get_random_questions()
-- (034_random_question_selection.sql) — that table feeds random sampling
-- for every student at a subject/level, and dumping topic-narrow
-- personalized content in there would pollute it. Also NOT built on
-- game_sessions/session_questions — that machinery is tightly coupled to
-- XP/streak/level-up/mastery logic that doesn't apply to a fixed, curated
-- assignment. Four self-contained tables instead: one shared question set
-- (assignment_questions) can be read by many targeted students
-- (assignment_targets), each with independent per-question answer state
-- (assignment_answers) — answer state can't live inline on the question
-- row here the way session_questions does for game_sessions, because one
-- question row is no longer owned by exactly one student.

CREATE TABLE public.assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject     subject NOT NULL,
  topic       TEXT NOT NULL,
  grade_label TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'archived')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL
);

CREATE INDEX ON public.assignments(created_by);

-- One row per targeted student, created alongside the draft at generation
-- time (not deferred to approval) — simpler, and actual visibility is still
-- gated on assignments.status via the policies below, so a target row
-- existing during draft leaks nothing.
CREATE TABLE public.assignment_targets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

CREATE INDEX ON public.assignment_targets(student_id);

-- Shared question content only — no per-student fields. answer/explanation
-- are never column-GRANTed to authenticated (stricter than public.questions),
-- released only via the SECURITY DEFINER functions below.
CREATE TABLE public.assignment_questions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  position      INT NOT NULL,
  type          question_type NOT NULL,
  prompt        TEXT NOT NULL,
  options       TEXT[],
  answer        TEXT NOT NULL,
  explanation   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, position)
);

CREATE INDEX ON public.assignment_questions(assignment_id);

-- Per (question, student) answer state — needed because one question row
-- can now be read by many targeted students.
CREATE TABLE public.assignment_answers (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_question_id UUID NOT NULL REFERENCES public.assignment_questions(id) ON DELETE CASCADE,
  student_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  student_answer         TEXT,
  is_correct             BOOLEAN,
  answered_at            TIMESTAMPTZ,
  UNIQUE (assignment_question_id, student_id)
);

CREATE INDEX ON public.assignment_answers(student_id);

-- Weekly generation quota, per adult account (not per student targeted) —
-- one row per creator, reset on read whenever the stored week_start has
-- rolled over. Kept as its own small table rather than more nullable
-- columns on users, mirroring belt_achievements/black_belt_achievements.
CREATE TABLE public.assignment_generation_usage (
  user_id    UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  count      INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_generation_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assignments: creator can read" ON public.assignments
  FOR SELECT USING (created_by = auth.uid());

CREATE POLICY "assignments: targeted student can read approved" ON public.assignments
  FOR SELECT USING (
    status = 'approved'
    AND EXISTS (SELECT 1 FROM public.assignment_targets t WHERE t.assignment_id = assignments.id AND t.student_id = auth.uid())
  );

CREATE POLICY "assignment_targets: creator can read" ON public.assignment_targets
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = assignment_targets.assignment_id AND a.created_by = auth.uid())
  );

CREATE POLICY "assignment_targets: student can read own row" ON public.assignment_targets
  FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "assignment_questions: creator can read" ON public.assignment_questions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = assignment_questions.assignment_id AND a.created_by = auth.uid())
  );

CREATE POLICY "assignment_questions: targeted student can read approved" ON public.assignment_questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      JOIN public.assignment_targets t ON t.assignment_id = a.id
      WHERE a.id = assignment_questions.assignment_id AND a.status = 'approved' AND t.student_id = auth.uid()
    )
  );

CREATE POLICY "assignment_answers: creator can read" ON public.assignment_answers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.assignment_questions aq
      JOIN public.assignments a ON a.id = aq.assignment_id
      WHERE aq.id = assignment_answers.assignment_question_id AND a.created_by = auth.uid()
    )
  );

CREATE POLICY "assignment_answers: student can read own rows" ON public.assignment_answers
  FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "assignment_generation_usage: own row" ON public.assignment_generation_usage
  FOR SELECT USING (user_id = auth.uid());

-- Table-wide SELECT for assignments/targets/answers is fine — none of these
-- carry answer-bearing columns. assignment_questions is the one exception:
-- SELECT is revoked and re-granted on a safe column subset below.
GRANT SELECT ON public.assignments TO authenticated;
GRANT ALL ON public.assignments TO service_role;

GRANT SELECT ON public.assignment_targets TO authenticated;
GRANT ALL ON public.assignment_targets TO service_role;

GRANT SELECT ON public.assignment_answers TO authenticated;
GRANT ALL ON public.assignment_answers TO service_role;

GRANT SELECT ON public.assignment_generation_usage TO authenticated;
GRANT ALL ON public.assignment_generation_usage TO service_role;

-- No `answer`/`explanation` in this column list — same posture as
-- 049_lock_down_questions_answer_columns.sql.
GRANT SELECT (id, assignment_id, position, type, prompt, options, created_at)
  ON public.assignment_questions TO authenticated;
GRANT ALL ON public.assignment_questions TO service_role;

-- All writes to every table above go through createAdminClient() from
-- server routes/actions after an explicit ownership/authorization check —
-- no direct client INSERT/UPDATE/DELETE grant to authenticated on any of
-- them, matching the roster-mutation posture in 062_classes.sql.

-- Atomic check-and-increment for the weekly quota. Uses auth.uid() only (no
-- actor param a caller could spoof) and date_trunc('week', now()) (ISO
-- Monday-start week, computed in Postgres to dodge client timezone drift).
-- The INSERT ... ON CONFLICT row lock serializes concurrent requests from
-- the same adult. Consumed once per generation request regardless of how
-- many students that request targets.
CREATE OR REPLACE FUNCTION public.try_consume_assignment_generation(p_max INT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_week_start DATE := date_trunc('week', now())::date;
  v_row public.assignment_generation_usage;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.assignment_generation_usage (user_id, week_start, count)
  VALUES (v_user_id, v_week_start, 0)
  ON CONFLICT (user_id) DO UPDATE
    SET count = CASE WHEN assignment_generation_usage.week_start = v_week_start
                      THEN assignment_generation_usage.count ELSE 0 END,
        week_start = v_week_start
  RETURNING * INTO v_row;

  IF v_row.count >= p_max THEN
    RETURN FALSE;
  END IF;

  UPDATE public.assignment_generation_usage
    SET count = count + 1, updated_at = now()
    WHERE user_id = v_user_id;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.try_consume_assignment_generation(INT) TO authenticated;

-- Full-detail read (including answer/explanation) for the creator's
-- review/edit UI only, gated on ownership. Mirrors get_question_detail
-- (049_lock_down_questions_answer_columns.sql).
CREATE OR REPLACE FUNCTION public.get_assignment_review_questions(p_assignment_id UUID)
-- "position" must be quoted here — Postgres's RETURNS TABLE grammar treats
-- the bare keyword specially (it's also the POSITION(x IN y) function), so
-- an unquoted "position INT" is a syntax error even though the same word
-- works fine as a plain CREATE TABLE column name above.
RETURNS TABLE(
  id UUID, "position" INT, type question_type, prompt TEXT, options TEXT[],
  answer TEXT, explanation TEXT
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT aq.id, aq.position, aq.type, aq.prompt, aq.options, aq.answer, aq.explanation
  FROM public.assignment_questions aq
  JOIN public.assignments a ON a.id = aq.assignment_id
  WHERE aq.assignment_id = p_assignment_id AND a.created_by = auth.uid()
  ORDER BY aq.position;
$$;

GRANT EXECUTE ON FUNCTION public.get_assignment_review_questions(UUID) TO authenticated;

-- Single-question answer/explanation lookup for grading, gated on the
-- caller being a target of an approved assignment. Only ever called from a
-- trusted server route, which uses the result to compute `correct` and
-- never returns the raw answer to the client.
CREATE OR REPLACE FUNCTION public.get_assignment_question_detail(p_assignment_question_id UUID)
RETURNS TABLE(answer TEXT, explanation TEXT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT aq.answer, aq.explanation
  FROM public.assignment_questions aq
  JOIN public.assignments a ON a.id = aq.assignment_id
  JOIN public.assignment_targets t ON t.assignment_id = a.id
  WHERE aq.id = p_assignment_question_id AND a.status = 'approved' AND t.student_id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION public.get_assignment_question_detail(UUID) TO authenticated;

-- Widen the parent-only student-progress RPCs so a school's staff can call
-- them for their own students too, via a shared authorization helper instead
-- of repeating the OR-check three times.
--
-- Regression note: this migration modifies functions the existing parent
-- dashboard depends on today (get_child_session_history,
-- get_child_daily_accuracy, get_child_reset_history) — the parent-facing
-- behavior is additive-only (the OR clause only adds new true cases, never
-- removes an existing one), but re-run the parent e2e suite after this ships.

CREATE OR REPLACE FUNCTION is_authorized_for_student(p_student_id UUID, p_actor_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (SELECT 1 FROM users u WHERE u.id = p_student_id AND u.parent_id = p_actor_id)
    OR EXISTS (
      SELECT 1 FROM class_students cs
      JOIN classes c ON c.id = cs.class_id
      JOIN school_staff ss ON ss.school_id = c.school_id
      WHERE cs.student_id = p_student_id AND ss.user_id = p_actor_id
    );
$$;

-- Never grant this one to authenticated: it's SECURITY DEFINER and accepts
-- an arbitrary p_actor_id with no check that it equals auth.uid(), so a
-- direct authenticated grant would let anyone probe arbitrary
-- (student, actor) pairs as a relationship-membership oracle — bypassing
-- RLS on users/school_staff/class_students. It's only ever called from
-- inside the SECURITY DEFINER functions below, which already run as the
-- function owner and so need no grant of their own to keep calling it —
-- same "reachable only through its wrappers" pattern as
-- get_leaderboard_ranked (see 055_revoke_anon_definer_execute.sql). This
-- project's public schema also grants EXECUTE on every new function to
-- anon/authenticated/service_role by default (ALTER DEFAULT PRIVILEGES,
-- outside our own migrations) — revoke that implicit grant too.
REVOKE EXECUTE ON FUNCTION is_authorized_for_student FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION get_child_session_history(
  p_child_id UUID,
  p_limit    INT DEFAULT 20,
  p_offset   INT DEFAULT 0
)
RETURNS TABLE(
  id               UUID,
  subject          TEXT,
  started_at       TIMESTAMPTZ,
  ended_at         TIMESTAMPTZ,
  duration_seconds INT,
  question_count   INT,
  correct_count    INT
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    gs.id,
    gs.subject::text,
    gs.started_at,
    gs.ended_at,
    EXTRACT(EPOCH FROM (gs.ended_at - gs.started_at))::int AS duration_seconds,
    COUNT(sq.id)::int                                        AS question_count,
    COUNT(sq.id) FILTER (WHERE sq.correct = true)::int      AS correct_count
  FROM game_sessions gs
  LEFT JOIN session_questions sq
    ON sq.session_id = gs.id AND sq.answered_at IS NOT NULL
  WHERE gs.user_id = p_child_id
    AND gs.ended_at IS NOT NULL
    AND gs.started_at >= now() - interval '30 days'
    AND is_authorized_for_student(p_child_id, auth.uid())
  GROUP BY gs.id, gs.subject, gs.started_at, gs.ended_at
  HAVING COUNT(sq.id) > 0
  ORDER BY gs.started_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

CREATE OR REPLACE FUNCTION get_child_daily_accuracy(p_child_id UUID)
RETURNS TABLE(
  day_start DATE,
  subject   TEXT,
  accuracy  NUMERIC
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    gs.started_at::date                                                            AS day_start,
    gs.subject::text                                                                AS subject,
    CASE
      WHEN COUNT(sq.id) = 0 THEN 0
      ELSE COUNT(sq.id) FILTER (WHERE sq.correct = true)::numeric / COUNT(sq.id)
    END                                                                              AS accuracy
  FROM game_sessions gs
  JOIN session_questions sq
    ON sq.session_id = gs.id AND sq.answered_at IS NOT NULL
  WHERE gs.user_id = p_child_id
    AND gs.ended_at IS NOT NULL
    AND gs.started_at >= now() - interval '12 weeks'
    AND is_authorized_for_student(p_child_id, auth.uid())
  GROUP BY gs.started_at::date, gs.subject
  ORDER BY day_start, gs.subject;
$$;

CREATE OR REPLACE FUNCTION get_child_reset_history(
  p_child_id UUID,
  p_limit    INT DEFAULT 20,
  p_offset   INT DEFAULT 0
)
RETURNS TABLE(
  id             UUID,
  subject        TEXT,
  previous_level INT,
  target_level   INT,
  reset_at       TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.subject::text,
    r.previous_level,
    r.target_level,
    r.reset_at
  FROM subject_level_resets r
  WHERE r.user_id = p_child_id
    AND r.reset_at >= now() - interval '30 days'
    AND is_authorized_for_student(p_child_id, auth.uid())
  ORDER BY r.reset_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

-- Grants are unchanged by this migration — each function already has its
-- own explicit `authenticated` grant with anon/PUBLIC revoked (see
-- 054_function_hardening.sql, 055_revoke_anon_definer_execute.sql); only the
-- function bodies changed via CREATE OR REPLACE.

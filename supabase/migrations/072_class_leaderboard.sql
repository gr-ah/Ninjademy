-- Opt-in per-class local leaderboard, off by default. Any staff member of
-- the school can toggle it for a class they manage — same authorization as
-- editing the class's name/floor/building (062's "classes: staff can
-- update" RLS policy is not owner-restricted).
ALTER TABLE public.classes ADD COLUMN leaderboard_enabled BOOLEAN NOT NULL DEFAULT false;
GRANT UPDATE (leaderboard_enabled) ON public.classes TO authenticated;

-- Exclude every school-rostered student from the global/public leaderboard,
-- independent of any class's leaderboard_enabled — schools get their own
-- opt-in local board (below) instead of appearing on the platform-wide one.
-- Both get_leaderboard and get_my_leaderboard_rank already route through
-- this one function, so this single edit fixes both.
CREATE OR REPLACE FUNCTION get_leaderboard_ranked(p_period TEXT, p_subject TEXT)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  WITH source AS (
    SELECT gs.user_id, SUM(gs.xp_earned)::bigint AS xp
    FROM game_sessions gs
    WHERE p_period IN ('week', 'month')
      AND (p_subject IS NULL OR gs.subject::text = p_subject)
      AND gs.started_at >= CASE p_period
            WHEN 'week'  THEN date_trunc('week', now())
            WHEN 'month' THEN date_trunc('month', now())
          END
    GROUP BY gs.user_id
    UNION ALL
    SELECT sl.user_id, SUM(sl.xp)::bigint AS xp
    FROM subject_levels sl
    WHERE p_period = 'all'
      AND (p_subject IS NULL OR sl.subject::text = p_subject)
    GROUP BY sl.user_id
  )
  SELECT
    RANK() OVER (ORDER BY s.xp DESC) AS rank,
    u.id AS user_id,
    COALESCE(NULLIF(split_part(u.name, ' ', 1), ''), 'Ninja') AS display_name,
    s.xp AS xp
  FROM source s
  JOIN users u ON u.id = s.user_id
  WHERE u.role = 'student'
    AND u.paused = false
    AND u.leaderboard_opt_out = false
    AND s.xp > 0
    AND NOT EXISTS (SELECT 1 FROM class_students cs WHERE cs.student_id = u.id);
$$;

-- Ranked leaderboard scoped to a single class. Only reachable through the
-- get_my_class_leaderboard*/status wrappers below (never granted directly)
-- — same "reachable only through validated wrappers" chokepoint as
-- get_leaderboard_ranked (055_revoke_anon_definer_execute.sql).
CREATE OR REPLACE FUNCTION get_class_leaderboard_ranked(p_class_id UUID, p_period TEXT, p_subject TEXT)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  WITH source AS (
    SELECT gs.user_id, SUM(gs.xp_earned)::bigint AS xp
    FROM game_sessions gs
    WHERE p_period IN ('week', 'month')
      AND (p_subject IS NULL OR gs.subject::text = p_subject)
      AND gs.started_at >= CASE p_period
            WHEN 'week'  THEN date_trunc('week', now())
            WHEN 'month' THEN date_trunc('month', now())
          END
    GROUP BY gs.user_id
    UNION ALL
    SELECT sl.user_id, SUM(sl.xp)::bigint AS xp
    FROM subject_levels sl
    WHERE p_period = 'all'
      AND (p_subject IS NULL OR sl.subject::text = p_subject)
    GROUP BY sl.user_id
  )
  SELECT
    RANK() OVER (ORDER BY s.xp DESC) AS rank,
    u.id AS user_id,
    COALESCE(NULLIF(split_part(u.name, ' ', 1), ''), 'Ninja') AS display_name,
    s.xp AS xp
  FROM source s
  JOIN users u ON u.id = s.user_id
  JOIN class_students cs ON cs.student_id = u.id
  WHERE cs.class_id = p_class_id
    AND u.role = 'student'
    AND u.paused = false
    AND u.leaderboard_opt_out = false
    AND s.xp > 0;
$$;

-- Caller's own class, resolved from auth.uid() rather than a client-supplied
-- id (same defensive posture as get_parent_entitlement (038) and
-- is_authorized_for_student (064) — never trust a passed id for a real user
-- session). A student is expected to belong to exactly one class in
-- practice (bulkCreateStudents enrolls into one class at creation time,
-- and no action ever adds a second) — class_students has no DB constraint
-- enforcing that, so this picks the earliest-enrolled row for determinism.
CREATE OR REPLACE FUNCTION get_my_class_leaderboard(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT glr.*
  FROM (
    SELECT cs.class_id FROM class_students cs WHERE cs.student_id = auth.uid()
    ORDER BY cs.added_at LIMIT 1
  ) my_class
  JOIN classes c ON c.id = my_class.class_id
  CROSS JOIN LATERAL get_class_leaderboard_ranked(c.id, p_period, p_subject) glr
  WHERE c.leaderboard_enabled = true
  ORDER BY glr.rank LIMIT 100;
$$;

-- Caller's own rank on their class's board, even outside the top 100.
CREATE OR REPLACE FUNCTION get_my_class_leaderboard_rank(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rank, xp FROM get_my_class_leaderboard(p_period, p_subject) WHERE user_id = auth.uid();
$$;

-- Lets the leaderboard page decide what to render for the caller without
-- needing direct (RLS-blocked) read access to class_students/classes:
-- whether they're a school-rostered student at all, and if so, whether
-- their class has turned the local board on.
CREATE OR REPLACE FUNCTION get_my_class_leaderboard_status()
RETURNS TABLE(is_school_student BOOLEAN, leaderboard_enabled BOOLEAN)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT true, COALESCE(c.leaderboard_enabled, false)
  FROM class_students cs
  JOIN classes c ON c.id = cs.class_id
  WHERE cs.student_id = auth.uid()
  ORDER BY cs.added_at LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION get_class_leaderboard_ranked FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_my_class_leaderboard, get_my_class_leaderboard_rank, get_my_class_leaderboard_status
  TO authenticated;
REVOKE EXECUTE ON FUNCTION get_my_class_leaderboard, get_my_class_leaderboard_rank, get_my_class_leaderboard_status
  FROM anon;

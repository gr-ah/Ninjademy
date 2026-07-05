-- Weekly/monthly/all-time leaderboards + Hall of Fame (Black Belt achievers).
-- See docs/leaderboards-hall-of-fame.md for the full design rationale.

-- Per-session XP total, incremented as answers are recorded. game_sessions
-- already carries started_at, so summing this column grouped by
-- date_trunc('week'/'month', started_at) gives calendar-period XP totals
-- without a full per-answer event log.
ALTER TABLE public.game_sessions ADD COLUMN xp_earned INTEGER NOT NULL DEFAULT 0;

-- Parent-controlled opt-out from both the leaderboard and the hall of fame.
ALTER TABLE public.users ADD COLUMN leaderboard_opt_out BOOLEAN NOT NULL DEFAULT false;

-- Atomic increment for xp_earned — avoids the read-modify-write race a plain
-- .update({xp_earned: old + delta}) would have under concurrent answers.
-- Not SECURITY DEFINER: the existing "game_sessions: own rows" RLS policy
-- already restricts UPDATEs to the caller's own sessions; the explicit
-- user_id check here is defense-in-depth, not the only guard.
CREATE OR REPLACE FUNCTION increment_session_xp(p_session_id UUID, p_xp_delta INT)
RETURNS void
LANGUAGE sql
AS $$
  UPDATE public.game_sessions
  SET xp_earned = xp_earned + p_xp_delta
  WHERE id = p_session_id AND user_id = auth.uid();
$$;

GRANT EXECUTE ON FUNCTION increment_session_xp TO authenticated;

-- Hall of Fame: one row per (user, subject) the first time a student reaches
-- Black Belt (level 91+, see apps/web/lib/belts.ts#getBeltIndexForLevel).
-- This is a permanent, public record — RLS allows reads by any authenticated
-- user but has no write policy for regular roles, so only the service-role
-- client (used from the answer route) can insert. Students can never fake
-- their own achievement.
CREATE TABLE public.black_belt_achievements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject     subject NOT NULL,
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, subject)
);

CREATE INDEX ON public.black_belt_achievements (subject, achieved_at);

ALTER TABLE public.black_belt_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "black_belt_achievements: read by authenticated" ON public.black_belt_achievements
  FOR SELECT USING (auth.role() = 'authenticated');

-- Shared ranking logic for get_leaderboard/get_my_leaderboard_rank. Not
-- granted directly to authenticated — only reachable through the two
-- SECURITY DEFINER wrappers below, which run as the function owner and so
-- already have EXECUTE rights on it.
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
    AND s.xp > 0;
$$;

-- Top 100 for the given period/subject. period is one of 'week' | 'month' |
-- 'all', validated at the TypeScript call site (LeaderboardPeriod union) —
-- an unrecognized value simply matches no CASE branch above and returns an
-- empty leaderboard rather than erroring.
CREATE OR REPLACE FUNCTION get_leaderboard(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, user_id UUID, display_name TEXT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM get_leaderboard_ranked(p_period, p_subject) ORDER BY rank LIMIT 100;
$$;

-- Caller's own rank, even when outside the top 100 (drives "Your rank: #482").
CREATE OR REPLACE FUNCTION get_my_leaderboard_rank(p_period TEXT, p_subject TEXT DEFAULT NULL)
RETURNS TABLE(rank BIGINT, xp BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rank, xp FROM get_leaderboard_ranked(p_period, p_subject) WHERE user_id = auth.uid();
$$;

-- Hall of fame for one subject, oldest achievement first. is_first marks the
-- student who reached Black Belt before anyone else in that subject.
-- Respects leaderboard_opt_out for consistency with the leaderboard itself.
CREATE OR REPLACE FUNCTION get_hall_of_fame(p_subject TEXT)
RETURNS TABLE(user_id UUID, display_name TEXT, achieved_at TIMESTAMPTZ, is_first BOOLEAN)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.user_id,
    COALESCE(NULLIF(split_part(u.name, ' ', 1), ''), 'Ninja') AS display_name,
    b.achieved_at,
    (ROW_NUMBER() OVER (ORDER BY b.achieved_at ASC) = 1) AS is_first
  FROM black_belt_achievements b
  JOIN users u ON u.id = b.user_id
  WHERE b.subject::text = p_subject
    AND u.leaderboard_opt_out = false
  ORDER BY b.achieved_at ASC;
$$;

GRANT EXECUTE ON FUNCTION get_leaderboard TO authenticated;
GRANT EXECUTE ON FUNCTION get_my_leaderboard_rank TO authenticated;
GRANT EXECUTE ON FUNCTION get_hall_of_fame TO authenticated;

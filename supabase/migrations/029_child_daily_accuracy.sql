-- Replace weekly accuracy trend with daily granularity — a single week of
-- data collapsed to one point per subject wasn't useful; per-day points
-- over the same rolling window show the trend clients actually want.
DROP FUNCTION IF EXISTS get_child_weekly_accuracy(UUID);

CREATE FUNCTION get_child_daily_accuracy(p_child_id UUID)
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
    AND EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = p_child_id AND u.parent_id = auth.uid()
    )
  GROUP BY gs.started_at::date, gs.subject
  ORDER BY day_start, gs.subject;
$$;

GRANT EXECUTE ON FUNCTION get_child_daily_accuracy TO authenticated;

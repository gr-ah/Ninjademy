-- Session history was showing sessions where the player quit before
-- answering any question as a misleading "0 questions, 0% accuracy" row.
-- Exclude sessions with zero answered questions entirely.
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
    AND EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = p_child_id AND u.parent_id = auth.uid()
    )
  GROUP BY gs.id, gs.subject, gs.started_at, gs.ended_at
  HAVING COUNT(sq.id) > 0
  ORDER BY gs.started_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

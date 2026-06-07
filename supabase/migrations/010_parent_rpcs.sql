-- RPC: session history for a child (parent-only; validates ownership inline)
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
  ORDER BY gs.started_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

-- RPC: weekly accuracy trend for a child (12-week rolling window)
CREATE OR REPLACE FUNCTION get_child_weekly_accuracy(p_child_id UUID)
RETURNS TABLE(
  week_start DATE,
  subject    TEXT,
  accuracy   NUMERIC
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    date_trunc('week', gs.started_at)::date                                       AS week_start,
    gs.subject::text                                                               AS subject,
    CASE
      WHEN COUNT(sq.id) = 0 THEN 0
      ELSE COUNT(sq.id) FILTER (WHERE sq.correct = true)::numeric / COUNT(sq.id)
    END                                                                            AS accuracy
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
  GROUP BY date_trunc('week', gs.started_at), gs.subject
  ORDER BY week_start, gs.subject;
$$;

-- RPC: weekly report data for the Edge Function (service-role only)
CREATE OR REPLACE FUNCTION get_weekly_report_data()
RETURNS TABLE(
  parent_email  TEXT,
  parent_name   TEXT,
  child_id      UUID,
  child_name    TEXT,
  child_email   TEXT,
  subject       TEXT,
  session_count BIGINT,
  correct_count BIGINT,
  total_count   BIGINT
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.email                                                   AS parent_email,
    p.name                                                    AS parent_name,
    u.id                                                      AS child_id,
    u.name                                                    AS child_name,
    u.email                                                   AS child_email,
    gs.subject::text                                          AS subject,
    COUNT(DISTINCT gs.id)                                     AS session_count,
    COUNT(sq.id) FILTER (WHERE sq.correct = true)            AS correct_count,
    COUNT(sq.id)                                              AS total_count
  FROM users u
  JOIN users p ON u.parent_id = p.id
  LEFT JOIN game_sessions gs
    ON gs.user_id = u.id
    AND gs.started_at >= now() - interval '7 days'
    AND gs.ended_at IS NOT NULL
  LEFT JOIN session_questions sq
    ON sq.session_id = gs.id AND sq.answered_at IS NOT NULL
  WHERE u.parent_id IS NOT NULL
  GROUP BY p.email, p.name, u.id, u.name, u.email, gs.subject
  ORDER BY p.email, u.name, gs.subject;
$$;

GRANT EXECUTE ON FUNCTION get_child_session_history TO authenticated;
GRANT EXECUTE ON FUNCTION get_child_weekly_accuracy TO authenticated;
GRANT EXECUTE ON FUNCTION get_weekly_report_data TO service_role;

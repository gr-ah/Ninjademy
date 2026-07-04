-- Daily reminder opt-out, shared by the new daily parent-email RPC below and
-- the existing streak-reminder push RPC (migration 014).
ALTER TABLE users ADD COLUMN daily_reminder_opt_in BOOLEAN NOT NULL DEFAULT true;

-- RPC: daily reminder targets — parents whose child hasn't played yet today
-- and who haven't opted out. One row per child; a parent with multiple kids
-- who haven't played gets one row per child, grouped client-side by the
-- calling Edge Function.
CREATE OR REPLACE FUNCTION get_daily_parent_reminder_targets()
RETURNS TABLE(
  parent_email TEXT,
  parent_name  TEXT,
  child_name   TEXT
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.email AS parent_email, p.name AS parent_name, u.name AS child_name
  FROM users u
  JOIN users p ON u.parent_id = p.id
  WHERE u.role = 'student'
    AND u.paused = false
    AND p.daily_reminder_opt_in = true
    AND p.email IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM game_sessions gs
      WHERE gs.user_id = u.id AND gs.started_at >= current_date
    )
  ORDER BY p.email, u.name;
$$;

REVOKE EXECUTE ON FUNCTION get_daily_parent_reminder_targets FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_daily_parent_reminder_targets TO service_role;

-- Extend the existing streak-reminder targeting to respect the same opt-out.
CREATE OR REPLACE FUNCTION get_streak_reminder_targets()
RETURNS TABLE(
  user_id      UUID,
  name         TEXT,
  token        TEXT,
  last_subject TEXT
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id, u.name, pt.token, y.last_subject
  FROM users u
  JOIN push_tokens pt ON pt.user_id = u.id
  JOIN LATERAL (
    SELECT gs.subject::text AS last_subject
    FROM game_sessions gs
    WHERE gs.user_id = u.id
      AND gs.started_at >= current_date - 1
      AND gs.started_at < current_date
    ORDER BY gs.started_at DESC
    LIMIT 1
  ) y ON true
  WHERE u.daily_reminder_opt_in = true
    AND NOT EXISTS (
      SELECT 1 FROM game_sessions gs2
      WHERE gs2.user_id = u.id AND gs2.started_at >= current_date
    );
$$;

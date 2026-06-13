-- RPC: streak-reminder targets — users who played yesterday (UTC) but not yet
-- today, one row per registered push token. Per-user timezones arrive with the
-- formal streak feature in Phase 2.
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
  WHERE NOT EXISTS (
    SELECT 1 FROM game_sessions gs2
    WHERE gs2.user_id = u.id AND gs2.started_at >= current_date
  );
$$;

REVOKE EXECUTE ON FUNCTION get_streak_reminder_targets FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_streak_reminder_targets TO service_role;

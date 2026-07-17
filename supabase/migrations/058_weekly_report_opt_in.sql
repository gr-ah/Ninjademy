-- Weekly report opt-out, mirroring daily_reminder_opt_in (migration 030).
-- Today the weekly-report Edge Function emails every parent unconditionally;
-- this lets a parent turn it off from Settings.
ALTER TABLE users ADD COLUMN weekly_report_opt_in BOOLEAN NOT NULL DEFAULT true;

-- 048_lock_down_users_column_privileges.sql replaced the table-wide UPDATE
-- grant with an explicit column allowlist — new client-writable columns must
-- be added to it individually.
GRANT UPDATE (weekly_report_opt_in) ON public.users TO authenticated;

-- Respect the new opt-out. CREATE OR REPLACE preserves the REVOKE EXECUTE
-- FROM PUBLIC/anon/authenticated already applied in 054/055 — this function
-- stays service_role-only.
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
    AND p.weekly_report_opt_in = true
  GROUP BY p.email, p.name, u.id, u.name, u.email, gs.subject
  ORDER BY p.email, u.name, gs.subject;
$$;

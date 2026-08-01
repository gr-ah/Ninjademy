-- Tracks which product tours (driver.js) a user has completed/dismissed, so
-- each auto-starts at most once per user. An open-ended set (not one column
-- per tour) since more per-feature tours are expected later — see
-- apps/web/lib/tours/.
ALTER TABLE users ADD COLUMN completed_tours TEXT[] NOT NULL DEFAULT '{}';

-- 048_lock_down_users_column_privileges.sql replaced the table-wide UPDATE
-- grant with an explicit column allowlist — new client-writable columns must
-- be added to it individually, same pattern as 058/059.
GRANT UPDATE (completed_tours) ON public.users TO authenticated;

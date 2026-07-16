-- Lets a parent turn off the in-game "Get a Hint" button for a child, mirroring
-- the paused/leaderboard_opt_out toggles already in Controls (009, 032).
ALTER TABLE users ADD COLUMN hints_disabled BOOLEAN NOT NULL DEFAULT false;

-- 048_lock_down_users_column_privileges.sql replaced the table-wide UPDATE
-- grant with an explicit column allowlist — new client-writable columns must
-- be added to it individually. Parents write this on the child's row via
-- "users: parent can update children", same path as paused/leaderboard_opt_out.
GRANT UPDATE (hints_disabled) ON public.users TO authenticated;

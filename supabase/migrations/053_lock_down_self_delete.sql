-- "users: own row", "game_sessions: own rows", and "subject_level_resets:
-- own rows" are FOR ALL, which bundles DELETE in with SELECT/INSERT/UPDATE.
-- A user can DELETE their own public.users row directly via PostgREST —
-- since public.users.id -> auth.users(id) is ON DELETE CASCADE in that
-- direction only, this orphans the auth.users row (still able to
-- authenticate, but with no profile) instead of actually deleting the
-- account, unlike the real deletion flow (admin.auth.admin.deleteUser(),
-- which cascades correctly and is what every delete-account route uses).
-- Same risk for game_sessions/subject_level_resets: a student could erase
-- their own session or reset history a parent is meant to be able to see.
--
-- No legitimate non-admin code calls .delete() on any of these three tables
-- — the only non-admin .delete() anywhere in the app is push_tokens
-- (unrelated); every real deletion here already goes through the
-- service-role client. SELECT/INSERT/UPDATE are untouched.
revoke delete on public.users, public.game_sessions, public.subject_level_resets
  from authenticated;

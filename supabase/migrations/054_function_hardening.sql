-- Resolves two classes of Supabase database-linter warnings:
--
-- 1. function_search_path_mutable — these five functions were created
--    before the SET search_path = public convention (established in
--    010_parent_rpcs.sql) was adopted; a mutable search_path lets a caller
--    who can create objects in a schema earlier in their session's
--    search_path shadow an unqualified identifier the function relies on.
--    ALTER FUNCTION ... SET is sufficient here (no CREATE OR REPLACE
--    needed) since we're only attaching a config parameter, not changing
--    behavior.
ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.username_available(text) SET search_path = public;
ALTER FUNCTION public.increment_session_xp(uuid, integer) SET search_path = public;
ALTER FUNCTION public.get_random_questions(text, integer[], text[], integer) SET search_path = public;

-- 2. anon/authenticated_security_definer_function_executable — Postgres
-- grants EXECUTE on a newly created function to the PUBLIC pseudo-role by
-- default, and anon/authenticated both inherit PUBLIC's privileges. None of
-- these SECURITY DEFINER functions ever revoked that default, so despite
-- each already having a deliberate, narrower GRANT (or, in the case of
-- get_child_reset_history, no grant at all — see below), anon has always
-- been able to call every one of them directly, bypassing the intended
-- audience entirely. Revoking FROM PUBLIC is a no-op for roles that were
-- never granted access and don't lose anything real; it only removes the
-- unintended implicit path. Follows the REVOKE ... FROM PUBLIC, anon,
-- authenticated precedent in 014_streak_reminder_rpc.sql /
-- 030_daily_reminder.sql.

-- Parent-only child-data RPCs: authenticated keeps its existing explicit
-- grant; only the implicit anon/PUBLIC path is closed.
REVOKE EXECUTE ON FUNCTION public.get_child_daily_accuracy(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_child_session_history(uuid, integer, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_parent_entitlement(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_question_detail(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_wrong_questions(uuid) FROM PUBLIC;

-- get_child_reset_history (036_subject_level_resets.sql) never got an
-- explicit GRANT at all — the parent dashboard's reset-history panel has
-- been working this whole time purely off the default PUBLIC grant. Revoke
-- that and replace it with the explicit authenticated grant its siblings
-- (get_child_session_history, get_child_daily_accuracy) already have.
REVOKE EXECUTE ON FUNCTION public.get_child_reset_history(uuid, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_child_reset_history(uuid, integer, integer) TO authenticated;

-- Leaderboard/hall-of-fame RPCs: authenticated keeps its explicit grant.
-- get_leaderboard_ranked was always meant to be reachable only through the
-- get_leaderboard/get_my_leaderboard_rank wrappers (its own migration
-- comment says so) — it runs as the function owner when called from inside
-- those wrappers, so it needs no direct grant of its own; only the implicit
-- PUBLIC path (which let anon/authenticated call it directly, skipping the
-- wrappers' shape) is being closed here.
REVOKE EXECUTE ON FUNCTION public.get_leaderboard_ranked(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_leaderboard_rank(text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_hall_of_fame(text) FROM PUBLIC;

-- Service-role-only RPC: matches the 014/030 pattern exactly — no human
-- session (anon or authenticated) should ever be able to call this, only
-- the weekly-report Edge Function via the service-role client.
REVOKE EXECUTE ON FUNCTION public.get_weekly_report_data() FROM PUBLIC, anon, authenticated;

-- Trigger-only function: invoked automatically by on_auth_user_created
-- (001_initial_schema.sql), which runs it as the function owner regardless
-- of the caller's grants — it was never meant to be callable via
-- /rest/v1/rpc/handle_new_user by anyone.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- username_available's anon/authenticated EXECUTE is intentional (see
-- 025_student_username.sql — students without an account yet must be able
-- to probe uniqueness pre-signup) and is already scoped by an explicit
-- GRANT, so no REVOKE here; the linter warning for it is expected.

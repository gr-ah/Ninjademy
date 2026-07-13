-- Follow-up to 054_function_hardening.sql, which didn't actually work for
-- most of its targets. That migration revoked EXECUTE FROM PUBLIC, on the
-- assumption that anon/authenticated's access to these functions was
-- inherited implicitly through the PUBLIC pseudo-role. Re-running the
-- linter after 054 shipped showed that assumption was wrong: only the two
-- functions where PUBLIC *and* anon *and* authenticated were all named
-- explicitly (handle_new_user, get_weekly_report_data) actually cleared.
--
-- The real mechanism: this project's public schema carries an
-- ALTER DEFAULT PRIVILEGES rule (part of Supabase's standard project
-- setup, not something in our own migrations) that grants EXECUTE
-- *directly* to anon, authenticated, and service_role on every function
-- created in public — not to PUBLIC. So `REVOKE ... FROM PUBLIC` was a
-- no-op for anon/authenticated on every function that already had its own
-- named grant from that default-privilege rule; only naming the roles
-- explicitly in the REVOKE removes them.
--
-- Parent-only child-data + entitlement/question RPCs: drop the anon grant,
-- authenticated keeps executing (matches the explicit GRANT each already
-- has from its own migration).
REVOKE EXECUTE ON FUNCTION public.get_child_daily_accuracy(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_child_reset_history(uuid, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_child_session_history(uuid, integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_parent_entitlement(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_question_detail(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_wrong_questions(uuid) FROM anon;

-- Leaderboard/hall-of-fame RPCs: same anon drop. get_leaderboard_ranked
-- additionally loses its (unintended, default-privilege-granted)
-- authenticated access too — its own migration's comment already says it's
-- meant to be reachable only through the get_leaderboard /
-- get_my_leaderboard_rank wrappers, which run it as the function owner and
-- so need no grant of their own to keep calling it.
REVOKE EXECUTE ON FUNCTION public.get_hall_of_fame(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_my_leaderboard_rank(text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard_ranked(text, text) FROM anon, authenticated;

-- Grant table-level privileges required for RLS policies to take effect.
-- RLS policies filter rows but do not themselves allow access — the role
-- must also have the appropriate table privilege.

GRANT SELECT ON public.questions TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subject_levels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_questions TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

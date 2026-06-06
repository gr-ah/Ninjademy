-- Back-fill existing users with a coding subject_levels row
-- Runs in a separate transaction after 002 commits the enum value
INSERT INTO public.subject_levels (user_id, subject, level, xp)
SELECT id, 'coding', 1, 0 FROM public.users
ON CONFLICT DO NOTHING;

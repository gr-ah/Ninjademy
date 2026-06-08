-- Backfill subject_levels for any user missing rows.
-- Users who signed up before migration 004 (seed trigger) may be missing rows
-- for some or all subjects, causing XP to silently not be saved.
INSERT INTO public.subject_levels (user_id, subject, level, xp)
SELECT u.id, s.subject, 1, 0
FROM public.users u
CROSS JOIN (
  VALUES ('math'::subject), ('reading'::subject), ('science'::subject),
         ('writing'::subject), ('coding'::subject)
) AS s(subject)
ON CONFLICT (user_id, subject) DO NOTHING;

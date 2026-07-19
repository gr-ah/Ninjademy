-- Admin-only kill switch for a school. NULL = active, non-null = disabled
-- (and records when), same nullable-timestamp convention as created_at/
-- created_by elsewhere in this table. Deliberately no UPDATE grant added for
-- `authenticated` here (unlike 069's address/country) — only the service-role
-- client (admin) may set this; staff cannot re-enable their own school.
ALTER TABLE public.schools ADD COLUMN disabled_at TIMESTAMPTZ;

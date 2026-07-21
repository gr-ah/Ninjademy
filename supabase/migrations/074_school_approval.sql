-- Admin-gated school approval. NULL = pending (blocks rostered students'
-- sign-in/play access until approved), non-null = approved. No backfill —
-- every existing school also starts pending; an admin must explicitly
-- approve each one via /admin/schools, same as new signups. Deliberately no
-- UPDATE grant for authenticated (same posture as disabled_at,
-- 070_school_disabled.sql) — only the service-role client may set this.
ALTER TABLE public.schools ADD COLUMN approved_at TIMESTAMPTZ;

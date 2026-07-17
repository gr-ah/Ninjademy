-- Co-teacher invite flow, modeled directly on pending_child_signup
-- (024_consent_flow.sql): touched ONLY by the service-role client in server
-- actions / the invite edge function. RLS is enabled with NO policies, so
-- `authenticated` is denied entirely (defense in depth on top of no grant).
CREATE TABLE public.pending_school_staff_invite (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token      TEXT NOT NULL UNIQUE,
  school_id  UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  staff_role TEXT NOT NULL DEFAULT 'teacher' CHECK (staff_role IN ('teacher', 'owner')),
  invited_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days'
);

CREATE INDEX ON public.pending_school_staff_invite(school_id);
CREATE INDEX ON public.pending_school_staff_invite(email);

ALTER TABLE public.pending_school_staff_invite ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.pending_school_staff_invite TO service_role;

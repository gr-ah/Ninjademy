-- Parental-consent flow for under-13 sign-ups (COPPA). A child who is age-gated
-- out of self-signup can ask a parent to approve via email; these tables back
-- that flow. Both are touched ONLY by the service-role (admin) client in server
-- actions / the consent edge function — RLS is enabled with NO policies, so the
-- `authenticated` role is denied entirely (defense in depth on top of no grant).

-- A child's request awaiting a parent's email approval. No child auth account
-- exists while this is pending — the row holds everything needed to create one
-- once a parent consents.
CREATE TABLE public.pending_child_signup (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token        TEXT NOT NULL UNIQUE,
  child_name   TEXT NOT NULL,
  birth_month  SMALLINT NOT NULL CHECK (birth_month BETWEEN 1 AND 12),
  birth_year   SMALLINT NOT NULL,
  parent_email TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'approved', 'completed', 'expired')),
  child_id     UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL DEFAULT now() + interval '7 days'
);

CREATE INDEX ON public.pending_child_signup(parent_email);

-- An immutable audit record of consent granted (verifiable parental consent v1:
-- email-magic-link ownership).
CREATE TABLE public.parental_consent (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  child_id     UUID REFERENCES public.users(id) ON DELETE SET NULL,
  child_name   TEXT NOT NULL,
  parent_email TEXT NOT NULL,
  method       TEXT NOT NULL DEFAULT 'email_magic_link',
  granted_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pending_child_signup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parental_consent     ENABLE ROW LEVEL SECURITY;

-- 007 granted privileges per-table; deliberately grant only the service role.
GRANT ALL ON public.pending_child_signup TO service_role;
GRANT ALL ON public.parental_consent     TO service_role;

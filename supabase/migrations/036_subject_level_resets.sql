-- Log level resets so parents can see them in session history.
-- Previously resetSubjectLevel() only updated subject_levels in place,
-- leaving no trace that a reset happened.
--
-- Idempotent throughout: an earlier attempt at this exact table/policies
-- was applied to dev outside of tracked migration history (orphaned by the
-- dev-branch delete+recreate that follows each release) and was never
-- cleaned up, so every statement here must tolerate the objects already
-- existing with identical definitions.
CREATE TABLE IF NOT EXISTS public.subject_level_resets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  subject        subject not null,
  previous_level int not null,
  target_level   int not null,
  reset_at       timestamptz not null default now()
);

CREATE INDEX IF NOT EXISTS subject_level_resets_user_id_reset_at_idx
  ON public.subject_level_resets (user_id, reset_at desc);

ALTER TABLE public.subject_level_resets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subject_level_resets: own rows" ON public.subject_level_resets;
CREATE POLICY "subject_level_resets: own rows" ON public.subject_level_resets
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "subject_level_resets: parent can read children" ON public.subject_level_resets;
CREATE POLICY "subject_level_resets: parent can read children" ON public.subject_level_resets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

GRANT SELECT, INSERT ON public.subject_level_resets TO authenticated;

-- Mirrors get_child_session_history's window and parent-auth check.
CREATE OR REPLACE FUNCTION get_child_reset_history(
  p_child_id UUID,
  p_limit    INT DEFAULT 20,
  p_offset   INT DEFAULT 0
)
RETURNS TABLE(
  id             UUID,
  subject        TEXT,
  previous_level INT,
  target_level   INT,
  reset_at       TIMESTAMPTZ
)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.subject::text,
    r.previous_level,
    r.target_level,
    r.reset_at
  FROM subject_level_resets r
  WHERE r.user_id = p_child_id
    AND r.reset_at >= now() - interval '30 days'
    AND EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = p_child_id AND u.parent_id = auth.uid()
    )
  ORDER BY r.reset_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

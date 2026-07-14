-- Full-history certificate log: one permanent row every time a student
-- crosses into a new belt in a subject — old belts stay visible as
-- certificates even after further advancement. Independent of
-- black_belt_achievements (Hall of Fame, migration 032) — that table and
-- its RPC are untouched by this migration.
CREATE TABLE public.belt_achievements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject     subject NOT NULL,
  belt_index  SMALLINT NOT NULL CHECK (belt_index BETWEEN 0 AND 9),
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, subject, belt_index)
);

CREATE INDEX ON public.belt_achievements (user_id, achieved_at DESC);

ALTER TABLE public.belt_achievements ENABLE ROW LEVEL SECURITY;

-- Mirrors subject_level_resets (036): self can read own certificates,
-- parent can read children's. Unlike black_belt_achievements this was
-- never meant to be a public record, so there's no broad "any
-- authenticated user" policy to later have to lock down (see 052) —
-- scoped RLS is the right shape from the start.
CREATE POLICY "belt_achievements: own rows" ON public.belt_achievements
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "belt_achievements: parent can read children" ON public.belt_achievements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

-- Unlike subject_level_resets, there is no legitimate self-INSERT case: a
-- belt is only ever crossed by the level-up computed server-side in
-- /api/sessions/[id]/answer, so all writes go through the service-role
-- client. This project's public schema grants INSERT/UPDATE/DELETE to
-- authenticated by default on every new table — revoke it explicitly
-- rather than relying on omission (same pattern as 050, 051).
REVOKE INSERT, UPDATE, DELETE ON public.belt_achievements FROM authenticated;

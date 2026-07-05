-- Fixes non-random question selection: selectAdaptiveQuestions previously
-- issued `.limit(count * 3)` with no `.order()`, so PostgREST returned a
-- stable, effectively-fixed prefix of the matching rows (physical/insertion
-- order from the bulk seed in 016_questions_10k.sql) every time. The
-- client-side shuffle() only reordered *within* that fixed prefix, never
-- sampling from the full matching pool. See apps/web/lib/questions.ts for
-- the two call sites this replaces.
--
-- Supabase's JS query builder .order() only accepts a real column name, not
-- an arbitrary SQL expression like random() — true ORDER BY random() has to
-- be pushed server-side via an RPC.
--
-- Not SECURITY DEFINER: the "questions: read by authenticated" RLS policy
-- (001_initial_schema.sql) already lets any authenticated user SELECT any
-- question row directly, with no per-user restriction. Running as the
-- default SECURITY INVOKER still evaluates that same policy against the
-- caller, so this grants no access beyond what direct table reads already
-- allow — it just relocates an already-unrestricted read into a form that
-- can express ORDER BY random().
--
-- p_subject/p_types are TEXT (not the subject/question_type enums),
-- matching the existing convention in get_leaderboard_ranked (032) of
-- casting enum columns to text for RPC params rather than typing the
-- parameter as the enum itself.
CREATE OR REPLACE FUNCTION get_random_questions(
  p_subject TEXT,
  p_levels  INT[],
  p_types   TEXT[],
  p_limit   INT
)
RETURNS TABLE(id UUID, type question_type, prompt TEXT, options TEXT[], level INT)
LANGUAGE sql
AS $$
  SELECT q.id, q.type, q.prompt, q.options, q.level
  FROM public.questions q
  WHERE q.subject::text = p_subject
    AND q.level = ANY(p_levels)
    AND q.type::text = ANY(p_types)
  ORDER BY random()
  LIMIT p_limit;
$$;

GRANT EXECUTE ON FUNCTION get_random_questions TO authenticated;

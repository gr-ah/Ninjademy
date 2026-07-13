-- "questions: read by authenticated" (001_initial_schema.sql) is row-level
-- only and column-agnostic — any authenticated user can SELECT the full row,
-- including `answer`, `answer_alternatives`, `explanation`, and `hint`,
-- directly via PostgREST with nothing but their own session and the public
-- anon key. This bypasses the app-layer ClientQuestion filtering entirely.
-- (034_random_question_selection.sql already flagged this same gap in
-- passing — "any authenticated user can SELECT any question row directly,
-- with no per-user restriction" — without fixing it, since that RPC itself
-- only ever touches display-safe columns.)
--
-- Three server routes legitimately need the answer-bearing columns, all via
-- the request-scoped (non-admin) client, so they're bound by the same
-- grants as a raw client fetch:
--   - getQuestion / getFullQuestion (apps/web/lib/queries/answers.ts), used
--     by /api/sessions/[id]/answer and /api/sessions/[id]/hint to grade
--     answers and build hints
--   - getWrongQuestionsFromSession (apps/web/lib/queries/sessions.ts), used
--     by /api/sessions/route.ts to generate remedial questions
-- Move these behind SECURITY DEFINER functions that only release the
-- answer-bearing columns for a question the caller has actually been served
-- in one of their own sessions — same pattern as get_parent_entitlement (038).

create or replace function public.get_question_detail(p_question_id uuid)
returns table (
  prompt text,
  options text[],
  answer text,
  answer_alternatives text[],
  explanation text,
  hint text,
  level integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.session_questions sq
    join public.game_sessions gs on gs.id = sq.session_id
    where sq.question_id = p_question_id and gs.user_id = auth.uid()
  ) then
    return;
  end if;

  return query
    select q.prompt, q.options, q.answer, q.answer_alternatives, q.explanation, q.hint, q.level
    from public.questions q
    where q.id = p_question_id;
end;
$$;

grant execute on function public.get_question_detail(uuid) to authenticated, service_role;

create or replace function public.get_wrong_questions(p_session_id uuid)
returns table (
  prompt text,
  options text[],
  answer text,
  level integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.game_sessions gs
    where gs.id = p_session_id and gs.user_id = auth.uid()
  ) then
    return;
  end if;

  return query
    select q.prompt, q.options, q.answer, q.level
    from public.session_questions sq
    join public.questions q on q.id = sq.question_id
    where sq.session_id = p_session_id and sq.correct = false
    limit 5;
end;
$$;

grant execute on function public.get_wrong_questions(uuid) to authenticated, service_role;

-- Lock direct table SELECT down to display-safe columns only. Same
-- table-wide-grant caveat as 048_lock_down_users_column_privileges.sql:
-- 007_grant_table_privileges.sql granted table-wide SELECT, so it must be
-- revoked entirely before a column subset can be re-granted.
revoke select on public.questions from authenticated;

grant select (id, subject, level, type, prompt, options, created_at)
  on public.questions to authenticated;

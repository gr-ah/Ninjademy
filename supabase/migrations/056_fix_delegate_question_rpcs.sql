-- 049_lock_down_questions_answer_columns.sql's get_question_detail and
-- get_wrong_questions check gs.user_id = auth.uid() — but the parent-
-- playing-as-child delegate flow (apps/web/lib/delegate-server.ts,
-- apps/web/lib/api-auth.ts's authGameplayRequest) calls through the
-- service-role admin client, which carries no JWT, so auth.uid() is null
-- and the ownership check always fails ("Question not found"). Apply the
-- same p_user_id-trusted-only-for-service_role pattern already used by
-- get_parent_entitlement (038_child_read_parent_entitlement.sql).
drop function if exists public.get_question_detail(uuid);
drop function if exists public.get_wrong_questions(uuid);

create or replace function public.get_question_detail(p_question_id uuid, p_user_id uuid default null)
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
declare
  v_user_id uuid;
begin
  v_user_id := case when auth.role() = 'service_role' then p_user_id else auth.uid() end;

  if not exists (
    select 1
    from public.session_questions sq
    join public.game_sessions gs on gs.id = sq.session_id
    where sq.question_id = p_question_id and gs.user_id = v_user_id
  ) then
    return;
  end if;

  return query
    select q.prompt, q.options, q.answer, q.answer_alternatives, q.explanation, q.hint, q.level
    from public.questions q
    where q.id = p_question_id;
end;
$$;

grant execute on function public.get_question_detail(uuid, uuid) to authenticated, service_role;

create or replace function public.get_wrong_questions(p_session_id uuid, p_user_id uuid default null)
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
declare
  v_user_id uuid;
begin
  v_user_id := case when auth.role() = 'service_role' then p_user_id else auth.uid() end;

  if not exists (
    select 1 from public.game_sessions gs
    where gs.id = p_session_id and gs.user_id = v_user_id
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

grant execute on function public.get_wrong_questions(uuid, uuid) to authenticated, service_role;

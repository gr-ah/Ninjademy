-- get_assignment_question_detail (077_assignments.sql) checks
-- t.student_id = auth.uid() — but the parent-playing-as-child delegate flow
-- (apps/web/lib/delegate-server.ts, apps/web/lib/api-auth.ts's
-- authGameplayRequest) calls through the service-role admin client, which
-- carries no JWT, so auth.uid() is null and the check always fails
-- ("Question not found"), making assignments unplayable in delegate mode.
-- Same p_user_id-trusted-only-for-service_role fix already applied to
-- get_question_detail/get_wrong_questions in
-- 056_fix_delegate_question_rpcs.sql.
DROP FUNCTION IF EXISTS public.get_assignment_question_detail(UUID);

CREATE OR REPLACE FUNCTION public.get_assignment_question_detail(p_assignment_question_id UUID, p_user_id UUID DEFAULT NULL)
RETURNS TABLE(answer TEXT, explanation TEXT)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := CASE WHEN auth.role() = 'service_role' THEN p_user_id ELSE auth.uid() END;

  RETURN QUERY
    SELECT aq.answer, aq.explanation
    FROM public.assignment_questions aq
    JOIN public.assignments a ON a.id = aq.assignment_id
    JOIN public.assignment_targets t ON t.assignment_id = a.id
    WHERE aq.id = p_assignment_question_id AND a.status = 'approved' AND t.student_id = v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_assignment_question_detail(UUID, UUID) TO authenticated, service_role;

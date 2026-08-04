-- Fixes "infinite recursion detected in policy for relation assignments",
-- introduced by 079_assignments.sql: assignments' "targeted student can
-- read approved" policy subqueries assignment_targets, whose own "creator
-- can read" policy subqueries assignments back — evaluating either table's
-- RLS re-triggers the other's, forever. Same failure mode
-- 078_fix_student_class_school_rls_recursion.sql already hit for
-- classes/class_students. Same fix: SECURITY DEFINER helpers that check
-- membership without going back through RLS on the tables they query (they
-- run as the function owner, which bypasses RLS unless a table has FORCE
-- ROW LEVEL SECURITY, which none here do) — every cross-table policy
-- condition below is replaced, not just the one pair that triggered the
-- error, since assignment_questions/assignment_answers' policies chain
-- through assignments/assignment_targets and would hit the same cycle.

DROP POLICY "assignments: targeted student can read approved" ON public.assignments;
DROP POLICY "assignment_targets: creator can read" ON public.assignment_targets;
DROP POLICY "assignment_questions: creator can read" ON public.assignment_questions;
DROP POLICY "assignment_questions: targeted student can read approved" ON public.assignment_questions;
DROP POLICY "assignment_answers: creator can read" ON public.assignment_answers;

CREATE OR REPLACE FUNCTION public.is_creator_of_assignment(p_assignment_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.assignments WHERE id = p_assignment_id AND created_by = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_creator_of_assignment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_creator_of_assignment TO authenticated;

CREATE OR REPLACE FUNCTION public.is_target_of_assignment(p_assignment_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.assignment_targets WHERE assignment_id = p_assignment_id AND student_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_target_of_assignment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_target_of_assignment TO authenticated;

CREATE OR REPLACE FUNCTION public.is_approved_target_of_assignment(p_assignment_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.assignment_targets t ON t.assignment_id = a.id
    WHERE a.id = p_assignment_id AND a.status = 'approved' AND t.student_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_approved_target_of_assignment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_target_of_assignment TO authenticated;

CREATE OR REPLACE FUNCTION public.is_creator_of_assignment_question(p_assignment_question_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.assignment_questions aq
    JOIN public.assignments a ON a.id = aq.assignment_id
    WHERE aq.id = p_assignment_question_id AND a.created_by = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_creator_of_assignment_question FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_creator_of_assignment_question TO authenticated;

CREATE POLICY "assignments: targeted student can read approved" ON public.assignments
  FOR SELECT USING (status = 'approved' AND public.is_target_of_assignment(id, auth.uid()));

CREATE POLICY "assignment_targets: creator can read" ON public.assignment_targets
  FOR SELECT USING (public.is_creator_of_assignment(assignment_id, auth.uid()));

CREATE POLICY "assignment_questions: creator can read" ON public.assignment_questions
  FOR SELECT USING (public.is_creator_of_assignment(assignment_id, auth.uid()));

CREATE POLICY "assignment_questions: targeted student can read approved" ON public.assignment_questions
  FOR SELECT USING (public.is_approved_target_of_assignment(assignment_id, auth.uid()));

CREATE POLICY "assignment_answers: creator can read" ON public.assignment_answers
  FOR SELECT USING (public.is_creator_of_assignment_question(assignment_question_id, auth.uid()));

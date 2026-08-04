-- Fixes "infinite recursion detected in policy for relation class_students",
-- introduced by 077's two new policies. class_students' own "staff can read"
-- policy (062_classes.sql) subqueries classes, so evaluating either of 077's
-- policies re-triggers class_students' RLS, which re-triggers classes' RLS,
-- forever — the exact same failure mode 067_fix_school_staff_rls_recursion.sql
-- already hit for school_staff/classes. Same fix: SECURITY DEFINER helpers
-- that check membership without going back through RLS on the tables they
-- query (they run as the function owner, which bypasses RLS unless a table
-- has FORCE ROW LEVEL SECURITY, which none here do).
DROP POLICY "classes: student can read own class" ON public.classes;
DROP POLICY "schools: student can read own school" ON public.schools;

CREATE OR REPLACE FUNCTION public.is_student_of_class(p_class_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.class_students WHERE class_id = p_class_id AND student_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_student_of_class FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_student_of_class TO authenticated;

CREATE OR REPLACE FUNCTION public.is_student_of_school(p_school_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.class_students cs
    JOIN public.classes c ON c.id = cs.class_id
    WHERE c.school_id = p_school_id AND cs.student_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_student_of_school FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_student_of_school TO authenticated;

CREATE POLICY "classes: student can read own class" ON public.classes
  FOR SELECT USING (public.is_student_of_class(id, auth.uid()));

CREATE POLICY "schools: student can read own school" ON public.schools
  FOR SELECT USING (public.is_student_of_school(id, auth.uid()));

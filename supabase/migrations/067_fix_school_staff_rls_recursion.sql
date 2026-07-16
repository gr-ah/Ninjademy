-- Fixes "infinite recursion detected in policy for relation school_staff",
-- which broke every query against public.users (and therefore getProfile for
-- every signed-in user, not just educators) as soon as 063's
-- "users: staff can read students" policy started joining into school_staff.
--
-- The recursion came from 061's "school_staff: read own school" policy: its
-- co-staff clause subqueries school_staff from within school_staff's own
-- USING clause, so Postgres has to re-apply that same policy to filter the
-- subquery's rows, forever. A SECURITY DEFINER helper sidesteps this by
-- checking membership without going back through school_staff's RLS — same
-- pattern as is_authorized_for_student (064_educator_rpcs.sql), except this
-- one is invoked directly from an RLS policy evaluated as `authenticated`,
-- so (unlike that one) it needs a direct EXECUTE grant.
CREATE OR REPLACE FUNCTION public.is_school_staff(p_school_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.school_staff WHERE school_id = p_school_id AND user_id = p_user_id
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_school_staff FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_school_staff TO authenticated;

DROP POLICY "school_staff: read own school" ON public.school_staff;
CREATE POLICY "school_staff: read own school" ON public.school_staff
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_school_staff(school_id, auth.uid())
  );

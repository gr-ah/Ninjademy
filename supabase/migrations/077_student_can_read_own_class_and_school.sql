-- 076_class_students_student_self_read.sql let a student read their own
-- class_students row(s), but isStudentSchoolDisabled/
-- isStudentSchoolPendingApproval (apps/web/lib/queries/schools.ts) embed
-- classes(schools(...)) from that row. PostgREST's embed silently resolves
-- to null when RLS blocks the embedded table rather than erroring, so
-- without these two policies isStudentSchoolDisabled was always false (a
-- disabled school's students were never actually blocked) and
-- isStudentSchoolPendingApproval was always true (an approved school's
-- students stayed stuck on "awaiting approval" forever) — for every real
-- rostered student, regardless of the school's actual state.
--
-- NOTE: this migration's policies cause "infinite recursion detected in
-- policy for relation class_students" — class_students' own "staff can
-- read" policy (062_classes.sql) subqueries classes, so evaluating these
-- policies re-triggers class_students' RLS, which re-triggers classes'
-- RLS, forever. Left as originally shipped (and already applied to dev via
-- CI's pre-merge `supabase db push`) rather than edited in place — Supabase
-- tracks applied migrations by version number, not content, so editing this
-- file after it's applied would silently no-op on dev. Fixed forward in
-- 078_fix_student_class_school_rls_recursion.sql, same pattern
-- 067_fix_school_staff_rls_recursion.sql used for the identical bug.
CREATE POLICY "classes: student can read own class" ON public.classes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_students cs
      WHERE cs.class_id = classes.id AND cs.student_id = auth.uid()
    )
  );

CREATE POLICY "schools: student can read own school" ON public.schools
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      WHERE c.school_id = schools.id AND cs.student_id = auth.uid()
    )
  );

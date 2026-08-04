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

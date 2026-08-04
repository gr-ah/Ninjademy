-- Lets a student read their own class_students row(s). Previously only
-- "class_students: staff can read" existed (062_classes.sql), so a student's
-- own session could never see whether they're rostered anywhere — this also
-- silently broke isStudentSchoolDisabled/isStudentSchoolPendingApproval
-- (apps/web/lib/queries/schools.ts), called from getProfile() with the
-- student's own client, which relies on exactly this read succeeding.
-- GRANT SELECT ON public.class_students TO authenticated already exists
-- (062_classes.sql) — only the missing policy is added here.
CREATE POLICY "class_students: student can read own row" ON public.class_students
  FOR SELECT USING (student_id = auth.uid());

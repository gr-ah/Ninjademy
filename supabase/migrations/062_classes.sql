CREATE TABLE public.classes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id  UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  -- Audit reference only — see schools.created_by for why this is
  -- nullable + SET NULL rather than RESTRICT (a class must outlive the
  -- staff member who created it).
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.classes(school_id);

-- A class is a roster/admin grouping only — it does not scope subject
-- access. Every student keeps access to all five subjects regardless of
-- which class they're rostered in, same as students under a parent.
CREATE TABLE public.class_students (
  class_id   UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, student_id)
);

CREATE INDEX ON public.class_students(student_id);

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "classes: staff can read" ON public.classes
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = classes.school_id AND ss.user_id = auth.uid())
  );

CREATE POLICY "classes: staff can insert" ON public.classes
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = classes.school_id AND ss.user_id = auth.uid())
  );

CREATE POLICY "classes: staff can update" ON public.classes
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = classes.school_id AND ss.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = classes.school_id AND ss.user_id = auth.uid())
  );

-- Deleting a class only unlinks its class_students rows (ON DELETE CASCADE)
-- — student accounts themselves are never touched by this.
CREATE POLICY "classes: staff can delete" ON public.classes
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = classes.school_id AND ss.user_id = auth.uid())
  );

-- Two-hop read: a class's roster is visible to any staff member of that
-- class's school.
CREATE POLICY "class_students: staff can read" ON public.class_students
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      JOIN public.school_staff ss ON ss.school_id = c.school_id
      WHERE c.id = class_students.class_id AND ss.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, DELETE ON public.classes TO authenticated;
GRANT UPDATE (name) ON public.classes TO authenticated;
GRANT ALL ON public.classes TO service_role;

GRANT SELECT ON public.class_students TO authenticated;
-- Roster mutation (add/remove a student) happens via the bulk-import/roster
-- server actions using createAdminClient() only — same posture as
-- school_staff writes.
GRANT ALL ON public.class_students TO service_role;

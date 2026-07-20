-- Optional grade + division on classes, for schools that group by grade
-- level and/or run multiple parallel sections. Same free-form TEXT +
-- length-CHECK + column-scoped GRANT pattern as floor/building. classes RLS
-- ("classes: staff can update", 062_classes.sql) already allows any staff
-- of the school to update, not owner-restricted, so no new RLS policy.
ALTER TABLE public.classes
  ADD COLUMN grade TEXT,
  ADD COLUMN division TEXT;

ALTER TABLE public.classes
  ADD CONSTRAINT classes_grade_length CHECK (char_length(grade) <= 30),
  ADD CONSTRAINT classes_division_length CHECK (char_length(division) <= 50);

-- 062_classes.sql's INSERT grant is table-wide already; UPDATE needs the
-- same explicit column grant floor/building got in 071.
GRANT UPDATE (grade, division) ON public.classes TO authenticated;

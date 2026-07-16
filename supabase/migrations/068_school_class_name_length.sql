-- schools.name and classes.name were unconstrained TEXT columns — caps them
-- at a reasonable length as defense in depth against pathological input via
-- the branding/class-rename forms. Server actions validate this too (see
-- MAX_NAME_LENGTH in app/(app)/educator/actions.ts) so this should never be
-- the first line of defense in practice, only a backstop.
ALTER TABLE public.schools
  ADD CONSTRAINT schools_name_length CHECK (char_length(name) <= 100);

ALTER TABLE public.classes
  ADD CONSTRAINT classes_name_length CHECK (char_length(name) <= 100);

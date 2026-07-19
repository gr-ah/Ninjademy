-- 062_classes.sql column-scoped the UPDATE grant to (name) only — extend it
-- for floor/building (added in 069) so an educator can edit a class's
-- location after creation, not just at creation time. Column grants are
-- additive, so this composes with the existing (name) grant rather than
-- replacing it — same pattern 069 already used for schools' address/country.
GRANT UPDATE (floor, building) ON public.classes TO authenticated;

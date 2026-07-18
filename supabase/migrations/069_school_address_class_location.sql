-- Free-form school address + a separate structured country (kept apart from
-- address specifically so it stays a clean, filterable value for future tax
-- logic — a free-text address can't be reliably parsed for that). Also adds
-- optional floor/building to classes, for schools large enough that a class
-- name alone doesn't say where to find the room.
ALTER TABLE public.schools
  ADD COLUMN address TEXT,
  ADD COLUMN country TEXT;

ALTER TABLE public.schools
  ADD CONSTRAINT schools_address_length CHECK (char_length(address) <= 300),
  ADD CONSTRAINT schools_country_length CHECK (char_length(country) <= 100);

ALTER TABLE public.classes
  ADD COLUMN floor TEXT,
  ADD COLUMN building TEXT;

ALTER TABLE public.classes
  ADD CONSTRAINT classes_floor_length CHECK (char_length(floor) <= 50),
  ADD CONSTRAINT classes_building_length CHECK (char_length(building) <= 100);

-- 061_schools.sql column-scoped the UPDATE grant to (name, logo_url,
-- accent_color) rather than the whole table — extend it, or
-- updateSchoolBranding's regular (non-admin) client update silently fails
-- for these two new columns. classes needs no equivalent change: floor/
-- building are set at creation, and 062's INSERT grant is table-wide.
GRANT UPDATE (address, country) ON public.schools TO authenticated;

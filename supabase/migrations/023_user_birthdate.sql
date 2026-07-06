-- Age gating (COPPA): capture birth month + year at sign-up so we can compute
-- age and decide parent vs child. Month + year only is data-minimizing — enough
-- to compute age without storing an exact date of birth for minors.
--
-- Columns are nullable: existing rows stay null and are back-filled by the
-- onboarding gate on next login. The existing "users: own row" RLS policy
-- (using auth.uid() = id) already covers self-updates to these columns.
ALTER TABLE public.users
  ADD COLUMN birth_year  smallint,
  ADD COLUMN birth_month smallint,
  ADD CONSTRAINT users_birth_month_chk
    CHECK (birth_month IS NULL OR birth_month BETWEEN 1 AND 12),
  ADD CONSTRAINT users_birth_year_chk
    CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND extract(year FROM now())::int);

-- Persist birth month/year from raw_user_meta_data, the same channel `name`
-- already flows through (set via signInWithOtp options.data). Keeps the existing
-- subject_levels seeding and the exception guard so signup is never blocked, and
-- still never sets role (defaults to 'student').
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, name, birth_month, birth_year)
  VALUES (
    new.id,
    new.email,
    COALESCE(
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(split_part(new.email, '@', 1), ''),
      'User'
    ),
    nullif(new.raw_user_meta_data->>'birth_month', '')::smallint,
    nullif(new.raw_user_meta_data->>'birth_year', '')::smallint
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subject_levels (user_id, subject, level, xp)
  VALUES
    (new.id, 'math',    1, 0),
    (new.id, 'reading', 1, 0),
    (new.id, 'science', 1, 0),
    (new.id, 'writing', 1, 0),
    (new.id, 'coding',  1, 0)
  ON CONFLICT (user_id, subject) DO NOTHING;

  RETURN new;
EXCEPTION WHEN others THEN
  -- Never block auth signup due to a profile-creation failure.
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

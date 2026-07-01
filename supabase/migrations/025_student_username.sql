-- Student usernames: a login handle for students who have no email. Students map
-- a username to a deterministic synthetic email (see apps/*/lib/username.ts) and
-- sign in with a password. Nullable so parents + grandfathered accounts stay NULL;
-- UNIQUE tolerates many NULLs. The CHECK mirrors USERNAME_RE in lib/username.ts.
ALTER TABLE public.users
  ADD COLUMN username text,
  ADD CONSTRAINT users_username_unique UNIQUE (username),
  ADD CONSTRAINT users_username_chk
    CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,20}$');

-- Persist username from signup metadata (lowercased so it satisfies the CHECK and
-- matches username_available). name falls back to the username when there is no
-- email local-part (username-only students). Keeps subject_levels seeding + the
-- exception guard so signup is never blocked, and still never sets role.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, name, username, birth_month, birth_year)
  VALUES (
    new.id,
    new.email,
    COALESCE(
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(new.raw_user_meta_data->>'username', ''),
      nullif(split_part(new.email, '@', 1), ''),
      'User'
    ),
    nullif(lower(new.raw_user_meta_data->>'username'), ''),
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

-- Pre-signup uniqueness probe. handle_new_user swallows errors, so a duplicate
-- username would NOT surface at signUp — the client checks here first (the UNIQUE
-- constraint is the backstop). SECURITY DEFINER so anon can probe uniqueness
-- without a SELECT grant on other users' rows; returns only a boolean.
CREATE OR REPLACE FUNCTION public.username_available(candidate text)
RETURNS boolean AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.users WHERE username = lower(candidate)
  );
$$ LANGUAGE sql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.username_available(text) TO anon, authenticated;

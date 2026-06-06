-- Seed one subject_levels row per subject when a new user signs up so that XP
-- increments can use UPDATE safely (no silent 0-row updates on missing rows).
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(split_part(new.email, '@', 1), ''),
      'User'
    )
  )
  on conflict (id) do nothing;

  insert into public.subject_levels (user_id, subject, level, xp)
  values
    (new.id, 'math',    1, 0),
    (new.id, 'reading', 1, 0),
    (new.id, 'science', 1, 0),
    (new.id, 'writing', 1, 0),
    (new.id, 'coding',  1, 0)
  on conflict (user_id, subject) do nothing;

  return new;
exception when others then
  -- Never block auth signup due to a profile-creation failure.
  return new;
end;
$$ language plpgsql security definer;

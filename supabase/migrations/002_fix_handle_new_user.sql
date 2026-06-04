-- Fix: handle_new_user trigger could block auth signup on any constraint violation.
-- Add ON CONFLICT DO NOTHING to handle duplicate signups gracefully,
-- a EXCEPTION block so no error inside the trigger can roll back auth.users,
-- and nullif() + fallback 'User' to prevent empty-string names.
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
  return new;
exception when others then
  -- Never block auth signup due to a profile-creation failure.
  -- The user row can be created lazily on first authenticated request.
  return new;
end;
$$ language plpgsql security definer;

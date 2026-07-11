-- Grants the admin role to the first admin account. No-op if the auth user
-- hasn't signed in yet (public.users row doesn't exist until handle_new_user
-- fires on first sign-in) — re-run manually after that if needed.
update public.users set role = 'admin' where email = 'tropics_toucans3d@icloud.com';

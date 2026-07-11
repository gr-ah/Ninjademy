-- 045_seed_admin_user ran before this account's first sign-in, so its UPDATE
-- was a no-op — the account signed up moments later with the default role.
-- Re-apply the grant now that the row exists.
update public.users set role = 'admin' where email = 'tropics_toucans3d@icloud.com';

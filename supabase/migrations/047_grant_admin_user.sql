-- 045_seed_admin_user ran before this account's first sign-in, so its UPDATE
-- was a no-op — the account signed up moments later with the default role.
-- 046_grant_admin_user (same content, renamed here) was itself a silent no-op:
-- the dev DB already had an orphaned "046" entry in schema_migrations from
-- unrelated drift, so `supabase db push` skipped it without ever running the
-- SQL. Re-applying under a genuinely free version number.
update public.users set role = 'admin' where email = 'tropics_toucans3d@icloud.com';

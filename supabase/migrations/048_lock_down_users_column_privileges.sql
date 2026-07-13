-- Two privilege-escalation gaps found in a live RLS/grants audit, not from a
-- reported symptom:
--
-- 1. "users: own row" (FOR ALL) and "users: parent can update children"
--    (UPDATE) have no WITH CHECK restricting `role`. Any signed-in student or
--    parent can PATCH their own (or their child's) row directly via PostgREST
--    — bypassing app code entirely — and set role = 'admin', which then
--    satisfies "questions: admin write"'s role check. Full admin access,
--    self-granted.
--
-- 2. 037_entitlements.sql's `revoke update (entitlement_status, ...)` never
--    took effect: 007_grant_table_privileges.sql already granted table-wide
--    UPDATE on public.users to authenticated, and a column-level REVOKE cannot
--    narrow a table-level GRANT — Postgres ACL semantics, confirmed live via
--    `select has_column_privilege('authenticated', 'public.users',
--    'entitlement_status', 'UPDATE')` returning true. Anyone could still
--    self-grant entitlement_status = 'active', fabricate trial/period dates,
--    or overwrite Paddle ids. The only correct fix is to revoke the
--    table-wide grant and re-grant UPDATE on exactly the columns legitimate
--    client code writes.

-- 1. Block self-escalation to admin. 'parent' stays reachable — upgradeToParent
-- (apps/web/app/(app)/parent/actions.ts, apps/mobile/app/onboarding.tsx)
-- self-promotes student -> parent via the non-admin client. Only 'admin' is
-- blocked; that role is only ever set via the service-role client
-- (app/(app)/admin/actions.ts, migrations 045-047).
alter policy "users: own row" on public.users
  with check (role <> 'admin'::user_role);

alter policy "users: parent can update children" on public.users
  with check (parent_id = auth.uid() and role <> 'admin'::user_role);

-- 2. Replace the blanket table-wide UPDATE grant with an exact column
-- allowlist matching every non-admin UPDATE call against public.users:
--   - theme                  apps/web/app/(app)/actions.ts, apps/mobile/lib/theme-store.ts
--   - role                   upgradeToParent (student -> parent only, enforced above)
--   - name                   updateChildName, updateParentName
--   - paused                 setChildPaused
--   - birth_month/birth_year onboarding/actions.ts, apps/mobile/app/onboarding.tsx
--   - daily_reminder_opt_in  updateReminderOptIn, apps/kid actions, mobile settings
--   - leaderboard_opt_out    setChildLeaderboardOptOut
-- Everything else — entitlement/Paddle fields, passcode_hash, username,
-- parent_id, email — is only ever written via createAdminClient(), which uses
-- service_role and bypasses grants/RLS entirely.
revoke update on public.users from authenticated;

grant update (
  name,
  role,
  theme,
  paused,
  birth_month,
  birth_year,
  daily_reminder_opt_in,
  leaderboard_opt_out
) on public.users to authenticated;

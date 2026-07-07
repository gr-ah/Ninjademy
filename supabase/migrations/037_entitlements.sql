-- Entitlement model (Phase 1): DB field + gate. See docs/ninjademy-entitlement-model.md.

create type entitlement_status as enum ('free', 'trialing', 'active', 'past_due', 'canceled');

alter table public.users
  add column entitlement_status entitlement_status not null default 'free',
  add column trial_ends_at timestamptz,
  add column trial_used boolean not null default false,
  add column grace_period_ends_at timestamptz,
  add column current_period_ends_at timestamptz,
  add column paddle_customer_id text,
  add column paddle_subscription_id text;

-- The "users: own row" policy (001_initial_schema.sql) is `for all using (auth.uid() = id)`
-- with no `with check`, so without this revoke an authenticated user could UPDATE their own
-- entitlement columns directly and self-grant access. SELECT stays covered by that same policy,
-- so the gate can still read status with the request-scoped client — only writes are locked down.
revoke update (
  entitlement_status, trial_ends_at, trial_used,
  grace_period_ends_at, current_period_ends_at,
  paddle_customer_id, paddle_subscription_id
) on public.users from authenticated;

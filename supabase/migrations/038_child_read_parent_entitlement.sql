-- Billing lives on the parent row; a child's own session needs to read that
-- row's entitlement status, but RLS is row-level, not column-level — a table
-- SELECT policy here would let a child's own supabase-js session read
-- anything on the parent's row (email, name, Paddle customer/subscription
-- ids), not just entitlement status. Use a SECURITY DEFINER function scoped
-- to exactly the four entitlement columns instead.
--
-- service_role (our own admin client, e.g. delegate mode in
-- apps/web/lib/delegate-server.ts) passes the child id explicitly since it
-- has no auth.uid() context. A real user session ignores that parameter and
-- resolves only their own parent — so this can never be used to probe
-- another family's entitlement.
create or replace function public.get_parent_entitlement(p_child_id uuid default null)
returns table (
  entitlement_status entitlement_status,
  trial_ends_at timestamptz,
  grace_period_ends_at timestamptz,
  current_period_ends_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_child_id uuid;
begin
  v_child_id := case when auth.role() = 'service_role' then p_child_id else auth.uid() end;

  return query
    select u.entitlement_status, u.trial_ends_at, u.grace_period_ends_at, u.current_period_ends_at
    from public.users u
    join public.users child on child.parent_id = u.id
    where child.id = v_child_id;
end;
$$;

grant execute on function public.get_parent_entitlement(uuid) to authenticated, service_role;

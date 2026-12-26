create table if not exists public.super_admin_mcp_connections (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Muse',
  token_hash text not null unique,
  scopes jsonb not null default '[]'::jsonb,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table if not exists public.super_admin_mcp_audit_events (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid references public.super_admin_mcp_connections(id) on delete set null,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  tool_name text,
  institution_id uuid references public.institutions(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.super_admin_mcp_connections enable row level security;
alter table public.super_admin_mcp_audit_events enable row level security;

drop policy if exists super_admin_mcp_connections_policy on public.super_admin_mcp_connections;
create policy super_admin_mcp_connections_policy
  on public.super_admin_mcp_connections
  for all to authenticated
  using (public.is_platform_super_admin())
  with check (public.is_platform_super_admin() and created_by = auth.uid());

drop policy if exists super_admin_mcp_audit_events_policy on public.super_admin_mcp_audit_events;
create policy super_admin_mcp_audit_events_policy
  on public.super_admin_mcp_audit_events
  for select to authenticated
  using (public.is_platform_super_admin());

revoke all on public.super_admin_mcp_connections from anon, authenticated;
revoke all on public.super_admin_mcp_audit_events from anon, authenticated;
grant select, insert, update on public.super_admin_mcp_connections to authenticated;
grant select on public.super_admin_mcp_audit_events to authenticated;

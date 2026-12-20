-- Centers, memberships and the helpers every access rule is built on.
--
-- Review finding S-03: in the reviewed codebase, every query had to remember to add
-- "where center_id = ...". One forgotten filter leaked another center's data.
-- Here the database enforces it: row-level security is on for every table that holds
-- center data, and the policies call the helpers below. A query that forgets the filter
-- still only sees the caller's own center.

create extension if not exists pgcrypto with schema extensions;

-- Helpers live in a schema the API does not expose, so nobody can call them over REST.
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

create table public.centers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 2 and 120),
  brand_color text not null default '#1f5aa6' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now()
);

create type public.staff_role as enum ('center_admin', 'tutor');

-- One row per staff member. A person works for exactly one center.
-- Parents are not staff: they are linked to individual students (see the invites migration).
create table public.memberships (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  center_id  uuid not null references public.centers (id) on delete cascade,
  role       public.staff_role not null,
  full_name  text not null check (length(full_name) between 1 and 120),
  created_at timestamptz not null default now()
);
create index memberships_center_idx on public.memberships (center_id);

-- The caller's center and role. SECURITY DEFINER so policies on memberships do not recurse;
-- search_path is pinned so the function cannot be hijacked by objects in other schemas.
create function app.current_center() returns uuid
language sql stable security definer set search_path = '' as $$
  select center_id from public.memberships where user_id = auth.uid()
$$;

create function app.current_staff_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.memberships where user_id = auth.uid()
$$;

create function app.is_center_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(app.current_staff_role() = 'center_admin', false)
$$;

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated;

alter table public.centers enable row level security;
alter table public.memberships enable row level security;

create policy "staff see their own center"
  on public.centers for select to authenticated
  using (id = app.current_center());

create policy "admins can rename their center"
  on public.centers for update to authenticated
  using (id = app.current_center() and app.is_center_admin())
  with check (id = app.current_center());

create policy "staff see colleagues in their center"
  on public.memberships for select to authenticated
  using (center_id = app.current_center());

-- Memberships are created by onboarding scripts with the service role, never from the browser.
revoke all on public.centers, public.memberships from anon, authenticated;
grant select, update (name, brand_color) on public.centers to authenticated;
grant select on public.memberships to authenticated;

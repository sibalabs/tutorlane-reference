-- Parent access through invite links.
--
-- Review finding S-04 was about sign-in links that never expired. Invite links here are built
-- the safe way: the raw token is shown once and never stored (only its SHA-256 hash is),
-- each link works once, expires after 72 hours, and only for the email it was sent to.
-- Issuing a new invite cancels any unused one for the same student and email.
-- (Password reset expiry itself is a Supabase Auth setting: see supabase/config.toml.)

create table public.parent_links (
  parent_id  uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null,
  center_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id),
  foreign key (student_id, center_id) references public.students (id, center_id) on delete cascade
);
create index parent_links_student_idx on public.parent_links (student_id);

create table public.parent_invites (
  id         uuid primary key default gen_random_uuid(),
  center_id  uuid not null,
  student_id uuid not null,
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  used_at    timestamptz,
  used_by    uuid references auth.users (id) on delete set null,
  created_by uuid not null references public.memberships (user_id),
  created_at timestamptz not null default now(),
  foreign key (student_id, center_id) references public.students (id, center_id) on delete cascade
);
create index parent_invites_student_idx on public.parent_invites (student_id);

create function app.is_parent_of(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parent_links l where l.student_id = p_student and l.parent_id = auth.uid())
$$;

-- Admins only. Returns the raw token exactly once; the app puts it in the email link.
create function public.create_parent_invite(p_student uuid, p_email text, p_valid_for interval default interval '72 hours')
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_center uuid;
  v_token  text;
begin
  if not (app.is_center_admin() and app.can_see_student(p_student)) then
    raise exception 'only a center admin can invite a parent for this student' using errcode = '42501';
  end if;
  if p_valid_for > interval '7 days' or p_valid_for <= interval '0' then
    raise exception 'an invite must expire within 7 days' using errcode = '22023';
  end if;
  select center_id into v_center from public.students where id = p_student;

  update public.parent_invites
     set expires_at = least(expires_at, now())
   where student_id = p_student and lower(email) = lower(p_email) and used_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.parent_invites (center_id, student_id, email, token_hash, expires_at, created_by)
  values (v_center, p_student, lower(trim(p_email)), sha256(convert_to(v_token, 'UTF8')), now() + p_valid_for, auth.uid());
  return v_token;
end $$;

-- Called by the signed-in parent who opened the link. One generic error for every failure,
-- so the response never reveals whether a token exists, was used or has expired.
create function public.accept_parent_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email   text;
  v_student uuid;
  v_center  uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid();

  update public.parent_invites
     set used_at = now(), used_by = auth.uid()
   where token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))
     and used_at is null
     and expires_at > now()
     and email = v_email
  returning student_id, center_id into v_student, v_center;

  if v_student is null then
    raise exception 'this invite link is invalid, already used or expired' using errcode = '22023';
  end if;

  insert into public.parent_links (parent_id, student_id, center_id)
  values (auth.uid(), v_student, v_center)
  on conflict do nothing;
  return v_student;
end $$;

alter table public.parent_links enable row level security;
alter table public.parent_invites enable row level security;

create policy "parents see their own links, admins see their center's"
  on public.parent_links for select to authenticated
  using (parent_id = auth.uid() or (center_id = app.current_center() and app.is_center_admin()));
create policy "admins remove parent access"
  on public.parent_links for delete to authenticated
  using (center_id = app.current_center() and app.is_center_admin());

create policy "admins see their center's invites"
  on public.parent_invites for select to authenticated
  using (center_id = app.current_center() and app.is_center_admin());

-- Parents can read the student record they are linked to (name and grade), nothing else.
create policy "parents see their own child"
  on public.students for select to authenticated
  using (app.is_parent_of(id));

revoke all on public.parent_links, public.parent_invites from anon, authenticated;
grant select, delete on public.parent_links to authenticated;
-- token_hash is deliberately left out: even admins never read it back.
grant select (id, center_id, student_id, email, expires_at, used_at, used_by, created_by, created_at) on public.parent_invites to authenticated;

revoke all on function app.is_parent_of(uuid) from public;
grant execute on function app.is_parent_of(uuid) to authenticated;
revoke all on function public.create_parent_invite(uuid, text, interval), public.accept_parent_invite(text) from public, anon;
grant execute on function public.create_parent_invite(uuid, text, interval), public.accept_parent_invite(text) to authenticated;

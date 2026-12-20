-- Students, tutor assignments and progress notes.
--
-- Access rules, enforced here rather than in application code:
--   center admins  -> every student and note in their own center
--   tutors         -> only the students assigned to them, in their own center
--   everyone else  -> nothing
-- The composite foreign keys make it impossible to attach a note or an assignment to a
-- student from a different center, even with the service role.

create table public.students (
  id           uuid primary key default gen_random_uuid(),
  center_id    uuid not null default app.current_center() references public.centers (id) on delete cascade,
  first_name   text not null check (length(first_name) between 1 and 80),
  last_name    text not null check (length(last_name) between 1 and 80),
  grade        smallint not null check (grade between 1 and 12),
  parent_email text check (parent_email is null or parent_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at   timestamptz not null default now(),
  unique (id, center_id)
);
create index students_center_idx on public.students (center_id);
-- The CSV import skips students that already exist (same center, same name, same grade).
create unique index students_identity_idx on public.students (center_id, lower(first_name), lower(last_name), grade);

create table public.tutor_assignments (
  center_id  uuid not null,
  tutor_id   uuid not null references public.memberships (user_id) on delete cascade,
  student_id uuid not null,
  primary key (tutor_id, student_id),
  foreign key (student_id, center_id) references public.students (id, center_id) on delete cascade
);
create index tutor_assignments_student_idx on public.tutor_assignments (student_id);

create table public.progress_notes (
  id         uuid primary key default gen_random_uuid(),
  center_id  uuid not null default app.current_center(),
  student_id uuid not null,
  author_id  uuid not null default auth.uid() references public.memberships (user_id),
  body       text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (student_id, center_id) references public.students (id, center_id) on delete cascade
);
create index progress_notes_student_idx on public.progress_notes (student_id, created_at desc);

-- One definition of "may this person see this student?", reused by every table and by storage.
create function app.can_see_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.students s
    where s.id = p_student
      and s.center_id = app.current_center()
      and (
        app.is_center_admin()
        or exists (select 1 from public.tutor_assignments a where a.student_id = s.id and a.tutor_id = auth.uid())
      )
  )
$$;
revoke all on function app.can_see_student(uuid) from public;
grant execute on function app.can_see_student(uuid) to authenticated;

-- A tutor who is unassigned keeps their notes, but the tutor must belong to the same center.
create function app.check_assignment_center() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.memberships m where m.user_id = new.tutor_id and m.center_id = new.center_id and m.role = 'tutor') then
    raise exception 'tutor % does not work at center %', new.tutor_id, new.center_id using errcode = '23514';
  end if;
  return new;
end $$;
create trigger tutor_assignments_same_center
  before insert or update on public.tutor_assignments
  for each row execute function app.check_assignment_center();

create function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger progress_notes_touch
  before update on public.progress_notes
  for each row execute function app.touch_updated_at();

alter table public.students enable row level security;
alter table public.tutor_assignments enable row level security;
alter table public.progress_notes enable row level security;

create policy "see students you are allowed to see"
  on public.students for select to authenticated
  using (app.can_see_student(id));
create policy "admins add students to their center"
  on public.students for insert to authenticated
  with check (center_id = app.current_center() and app.is_center_admin());
create policy "admins edit students in their center"
  on public.students for update to authenticated
  using (center_id = app.current_center() and app.is_center_admin())
  with check (center_id = app.current_center());

create policy "see assignments in your center"
  on public.tutor_assignments for select to authenticated
  using (center_id = app.current_center() and (app.is_center_admin() or tutor_id = auth.uid()));
create policy "admins manage assignments"
  on public.tutor_assignments for all to authenticated
  using (center_id = app.current_center() and app.is_center_admin())
  with check (center_id = app.current_center() and app.is_center_admin());

create policy "see notes for students you can see"
  on public.progress_notes for select to authenticated
  using (app.can_see_student(student_id));
create policy "write notes for students you can see"
  on public.progress_notes for insert to authenticated
  with check (author_id = auth.uid() and center_id = app.current_center() and app.can_see_student(student_id));
create policy "edit only your own notes"
  on public.progress_notes for update to authenticated
  using (author_id = auth.uid() and app.can_see_student(student_id))
  with check (author_id = auth.uid() and app.can_see_student(student_id));
-- No delete policy: notes are corrected, not removed. Every change is in the audit log.

revoke all on public.students, public.tutor_assignments, public.progress_notes from anon, authenticated;
grant select, insert, update (first_name, last_name, grade, parent_email) on public.students to authenticated;
grant select, insert, delete on public.tutor_assignments to authenticated;
grant select, insert (student_id, body), update (body) on public.progress_notes to authenticated;

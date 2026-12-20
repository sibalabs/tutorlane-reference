-- Progress reports and the private bucket that holds the PDFs.
--
-- Review findings S-01 and S-02: report PDFs sat in a publicly readable bucket, and the
-- download route took a report id without checking the center, so one center could fetch
-- another center's student reports by changing the id.
-- Here the bucket is private, every file lives under <center_id>/<student_id>/, and the
-- storage policies apply the same "may this person see this student?" rule as the tables.
-- The app hands out signed links that expire after 60 seconds, created only after the
-- database has confirmed the caller can read the report row.

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  center_id    uuid not null default app.current_center(),
  student_id   uuid not null,
  period_label text not null check (length(period_label) between 1 and 60),
  storage_path text not null unique,
  created_by   uuid not null default auth.uid() references public.memberships (user_id),
  created_at   timestamptz not null default now(),
  foreign key (student_id, center_id) references public.students (id, center_id) on delete cascade,
  -- The path must match the row, so a report row can never point at another center's file.
  check (storage_path = center_id::text || '/' || student_id::text || '/' || id::text || '.pdf')
);
create index reports_student_idx on public.reports (student_id, created_at desc);

alter table public.reports enable row level security;

create policy "staff see reports for students they can see"
  on public.reports for select to authenticated
  using (app.can_see_student(student_id));
create policy "parents see their own child's reports"
  on public.reports for select to authenticated
  using (app.is_parent_of(student_id));
create policy "staff create reports for students they can see"
  on public.reports for insert to authenticated
  with check (center_id = app.current_center() and created_by = auth.uid() and app.can_see_student(student_id));

revoke all on public.reports from anon, authenticated;
grant select, insert (id, student_id, period_label, storage_path) on public.reports to authenticated;

-- Private bucket: PDFs only, 5 MB max.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- "<center>/<student>/<file>" -> may the caller read it?
create function app.can_read_report_object(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := string_to_array(p_name, '/');
  v_student uuid;
begin
  if array_length(parts, 1) <> 3 or parts[1] !~ '^[0-9a-f-]{36}$' or parts[2] !~ '^[0-9a-f-]{36}$' then
    return false;
  end if;
  v_student := parts[2]::uuid;
  return exists (
    select 1 from public.students s
    where s.id = v_student and s.center_id = parts[1]::uuid
      and (app.can_see_student(v_student) or app.is_parent_of(v_student))
  );
end $$;

-- Staff may upload only into their own center's folder, for a student they can see.
create function app.can_write_report_object(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := string_to_array(p_name, '/');
begin
  if array_length(parts, 1) <> 3 or parts[2] !~ '^[0-9a-f-]{36}$' or parts[3] !~ '^[0-9a-f-]{36}\.pdf$' then
    return false;
  end if;
  return parts[1] = app.current_center()::text and app.can_see_student(parts[2]::uuid);
end $$;

revoke all on function app.can_read_report_object(text), app.can_write_report_object(text) from public;
grant execute on function app.can_read_report_object(text), app.can_write_report_object(text) to authenticated;

create policy "read report files you are allowed to see"
  on storage.objects for select to authenticated
  using (bucket_id = 'reports' and app.can_read_report_object(name));
create policy "staff upload report files for their own center"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and app.can_write_report_object(name));
-- No update or delete policies: a report is a record of what was sent to the parent.

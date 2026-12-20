-- Shared fixtures and helpers for the database tests. Loaded once, after the migrations.
-- Two invented centers, so every test can check that one center never sees the other.

create schema test;
grant usage on schema test to anon, authenticated;

-- Pass or fail one check. Failing stops the run (psql runs with ON_ERROR_STOP).
create function test.ok(passed boolean, label text) returns void language plpgsql as $$
begin
  if passed is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'ok - %', label;
end $$;

-- Runs a statement as the current role and requires it to fail with the given SQLSTATE.
create function test.fails(stmt text, expected text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected then raise notice 'ok - %', label; return; end if;
    raise exception 'FAIL: % (expected %, got %: %)', label, expected, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (statement succeeded)', label;
end $$;

-- Runs a statement and returns how many rows it touched.
create function test.rows(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema test to anon, authenticated;

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@maple.example'),
  ('a0000000-0000-4000-8000-000000000002', 'tutor.one@maple.example'),
  ('a0000000-0000-4000-8000-000000000003', 'tutor.two@maple.example'),
  ('b0000000-0000-4000-8000-000000000001', 'admin@riverside.example'),
  ('b0000000-0000-4000-8000-000000000002', 'tutor@riverside.example'),
  ('c0000000-0000-4000-8000-000000000001', 'parent.one@example.com'),
  ('c0000000-0000-4000-8000-000000000002', 'someone.else@example.com');

insert into public.centers (id, name) values
  ('aaaaaaaa-0000-4000-8000-000000000000', 'Maple Learning Center'),
  ('bbbbbbbb-0000-4000-8000-000000000000', 'Riverside Tutoring');

insert into public.memberships (user_id, center_id, role, full_name) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000000', 'center_admin', 'Avery Admin'),
  ('a0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000000', 'tutor', 'Tess Tutor'),
  ('a0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000000', 'tutor', 'Theo Tutor'),
  ('b0000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000000', 'center_admin', 'Rae Admin'),
  ('b0000000-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000000', 'tutor', 'Rio Tutor');

insert into public.students (id, center_id, first_name, last_name, grade, parent_email) values
  ('51000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000000', 'Mia', 'Lopez', 5, 'parent.one@example.com'),
  ('51000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000000', 'Noah', 'Kim', 7, null),
  ('52000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000000', 'Ava', 'Shah', 6, null);

insert into public.tutor_assignments (center_id, tutor_id, student_id) values
  ('aaaaaaaa-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000000', 'b0000000-0000-4000-8000-000000000002', '52000000-0000-4000-8000-000000000001');

insert into public.progress_notes (id, center_id, student_id, author_id, body) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000000', '51000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Fractions: solid. Next: decimals.'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000000', '51000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Parent asked for a weekly summary.'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000000', '52000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'Reading level up one band.');

insert into public.reports (id, center_id, student_id, period_label, storage_path, created_by) values
  ('a2000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000000', '51000000-0000-4000-8000-000000000001', 'Fall 2026',
   'aaaaaaaa-0000-4000-8000-000000000000/51000000-0000-4000-8000-000000000001/a2000000-0000-4000-8000-000000000001.pdf', 'a0000000-0000-4000-8000-000000000002'),
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000000', '52000000-0000-4000-8000-000000000001', 'Fall 2026',
   'bbbbbbbb-0000-4000-8000-000000000000/52000000-0000-4000-8000-000000000001/b2000000-0000-4000-8000-000000000001.pdf', 'b0000000-0000-4000-8000-000000000002');

insert into storage.objects (bucket_id, name, owner) values
  ('reports', 'aaaaaaaa-0000-4000-8000-000000000000/51000000-0000-4000-8000-000000000001/a2000000-0000-4000-8000-000000000001.pdf', 'a0000000-0000-4000-8000-000000000002'),
  ('reports', 'bbbbbbbb-0000-4000-8000-000000000000/52000000-0000-4000-8000-000000000001/b2000000-0000-4000-8000-000000000001.pdf', 'b0000000-0000-4000-8000-000000000002');

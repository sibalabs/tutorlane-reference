-- Review findings S-01 and S-02: report PDFs are private, and the database decides who can
-- read each file before the app ever creates a download link.
\ir _people.sql

select test.ok((select not public from storage.buckets where id = 'reports'), 'the reports bucket is private');
select test.ok((select allowed_mime_types = array['application/pdf'] from storage.buckets where id = 'reports'), 'the reports bucket accepts PDFs only');

:tutor_a1
select test.ok((select count(*) from reports) = 1, 'tutor sees the report for their assigned student');
select test.ok((select count(*) from storage.objects where bucket_id = 'reports') = 1, 'tutor can read only that report file');
select test.ok(test.rows($q$insert into storage.objects (bucket_id, name) values ('reports', 'aaaaaaaa-0000-4000-8000-000000000000/51000000-0000-4000-8000-000000000001/a2000000-0000-4000-8000-0000000000aa.pdf')$q$) = 1,
  'tutor can upload a report for their own student into their own center folder');
select test.fails($q$insert into storage.objects (bucket_id, name) values ('reports', 'bbbbbbbb-0000-4000-8000-000000000000/52000000-0000-4000-8000-000000000001/a2000000-0000-4000-8000-0000000000bb.pdf')$q$,
  '42501', 'tutor cannot upload into another center''s folder');
select test.fails($q$insert into storage.objects (bucket_id, name) values ('reports', 'aaaaaaaa-0000-4000-8000-000000000000/51000000-0000-4000-8000-000000000002/a2000000-0000-4000-8000-0000000000cc.pdf')$q$,
  '42501', 'tutor cannot upload a report for a student who is not assigned to them');
select test.fails($q$insert into storage.objects (bucket_id, name) values ('reports', 'aaaaaaaa-0000-4000-8000-000000000000/../secret.pdf')$q$,
  '42501', 'paths that do not follow center/student/report.pdf are refused');
select test.ok(test.rows($q$delete from storage.objects where bucket_id = 'reports'$q$) = 0, 'report files cannot be deleted');
select test.fails($q$insert into reports (id, student_id, period_label, storage_path) values ('a2000000-0000-4000-8000-0000000000dd', '51000000-0000-4000-8000-000000000001', 'Winter',
  'bbbbbbbb-0000-4000-8000-000000000000/51000000-0000-4000-8000-000000000001/a2000000-0000-4000-8000-0000000000dd.pdf')$q$,
  '23514', 'a report row cannot point at a file in another center''s folder');

:admin_b
select test.ok(not exists (select 1 from reports where center_id = 'aaaaaaaa-0000-4000-8000-000000000000'), 'the other center cannot see this center''s report rows');
select test.ok(not exists (select 1 from storage.objects where name like 'aaaaaaaa-%'),
  'the other center cannot read this center''s report files, even knowing the exact path');

:outsider
select test.ok((select count(*) from reports) + (select count(*) from storage.objects) = 0, 'a person with no access sees no reports and no files');

:anon
select test.ok((select count(*) from storage.objects) = 0, 'signed-out visitors cannot read any report file');

:owner

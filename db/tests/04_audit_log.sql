-- Review finding S-05: every change to students, notes and assignments is recorded,
-- and nobody can rewrite the record.
\ir _people.sql

:tutor_a1
update progress_notes set body = 'Fractions: solid. Next: decimals and percentages.' where id = 'a1000000-0000-4000-8000-000000000001';
select test.ok((select count(*) from audit_log) = 0, 'tutors cannot read the audit log');

:admin_a
select test.ok(exists (
  select 1 from audit_log
  where table_name = 'progress_notes' and row_id = 'a1000000-0000-4000-8000-000000000001' and action = 'update'
    and actor_id = 'a0000000-0000-4000-8000-000000000002'
    and old_row ->> 'body' = 'Fractions: solid. Next: decimals.'
    and new_row ->> 'body' = 'Fractions: solid. Next: decimals and percentages.'
), 'an edited note is logged with who changed it, and the old and new text');
select test.ok(not exists (select 1 from audit_log where center_id <> 'aaaaaaaa-0000-4000-8000-000000000000'), 'admins see only their own center''s log');
select test.fails('update audit_log set actor_id = null', '42501', 'admins cannot edit the audit log');
select test.fails('delete from audit_log', '42501', 'admins cannot delete from the audit log');
insert into tutor_assignments (center_id, tutor_id, student_id)
  values ('aaaaaaaa-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000003', '51000000-0000-4000-8000-000000000002');
select test.ok(exists (select 1 from audit_log where table_name = 'tutor_assignments' and action = 'insert' and row_id = '51000000-0000-4000-8000-000000000002'),
  'assigning a tutor is logged');

:admin_b
select test.ok(not exists (select 1 from audit_log where center_id = 'aaaaaaaa-0000-4000-8000-000000000000'), 'the other center cannot read this center''s log');

:owner
select test.fails('delete from audit_log', '42501', 'even the database owner cannot delete log rows');
select test.fails('update audit_log set action = ''insert''', '42501', 'even the database owner cannot edit log rows');
select test.fails('truncate audit_log', '42501', 'even the database owner cannot truncate the log');

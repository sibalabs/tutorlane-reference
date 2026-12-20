-- Review findings S-01 and S-03: one center must never see or change another center's data,
-- even when a query forgets to filter by center.
\ir _people.sql

:admin_a
select test.ok((select count(*) from students) = 2, 'center admin sees both students in their center');
select test.ok(not exists (select 1 from students where center_id = 'bbbbbbbb-0000-4000-8000-000000000000'), 'center admin sees no student from the other center');
select test.ok((select count(*) from progress_notes) = 2, 'an unfiltered notes query returns only this center''s notes');
select test.ok((select count(*) from centers) = 1, 'staff see only their own center');
select test.fails($q$insert into students (center_id, first_name, last_name, grade) values ('bbbbbbbb-0000-4000-8000-000000000000', 'Eve', 'Intruder', 4)$q$,
  '42501', 'admin cannot add a student to another center');
select test.ok(test.rows($q$update students set grade = 12 where id = '52000000-0000-4000-8000-000000000001'$q$) = 0,
  'admin cannot edit another center''s student (no rows touched)');
select test.fails($q$insert into tutor_assignments (center_id, tutor_id, student_id) values ('aaaaaaaa-0000-4000-8000-000000000000', 'b0000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000002')$q$,
  '23514', 'admin cannot assign a tutor from another center');
select test.fails($q$insert into tutor_assignments (center_id, tutor_id, student_id) values ('aaaaaaaa-0000-4000-8000-000000000000', 'a0000000-0000-4000-8000-000000000003', '52000000-0000-4000-8000-000000000001')$q$,
  '23503', 'an assignment cannot point at another center''s student');

:tutor_a1
select test.ok((select array_agg(first_name) from students) = array['Mia'], 'tutor sees only the student assigned to them');
select test.ok((select count(*) from progress_notes) = 2, 'tutor sees every note on their assigned student');
select test.ok(test.rows($q$insert into progress_notes (student_id, body) values ('51000000-0000-4000-8000-000000000001', 'Worked on long division.')$q$) = 1,
  'tutor can write a note for their assigned student');
select test.fails($q$insert into progress_notes (student_id, body) values ('51000000-0000-4000-8000-000000000002', 'Not my student')$q$,
  '42501', 'tutor cannot write a note for a student who is not assigned to them');
select test.fails($q$insert into progress_notes (student_id, body) values ('52000000-0000-4000-8000-000000000001', 'Other center')$q$,
  '42501', 'tutor cannot write a note for another center''s student');
select test.ok(test.rows($q$update progress_notes set body = 'changed' where id = 'a1000000-0000-4000-8000-000000000002'$q$) = 0,
  'tutor cannot edit a note someone else wrote');
select test.fails($q$delete from progress_notes where id = 'a1000000-0000-4000-8000-000000000001'$q$,
  '42501', 'notes cannot be deleted, only corrected');
select test.fails($q$insert into students (first_name, last_name, grade) values ('New', 'Kid', 3)$q$,
  '42501', 'tutors cannot add students');

:tutor_a2
select test.ok((select count(*) from students) = 0, 'a tutor with no assignments sees no students');

:admin_b
select test.ok((select array_agg(first_name) from students) = array['Ava'], 'the other center''s admin sees only their own student');
select test.ok((select count(*) from progress_notes) = 1, 'the other center''s admin sees only their own notes');

:outsider
select test.ok((select count(*) from students) + (select count(*) from progress_notes) + (select count(*) from centers) = 0,
  'a signed-in person with no membership sees nothing');
select test.fails($q$insert into memberships (user_id, center_id, role, full_name) values (auth.uid(), 'aaaaaaaa-0000-4000-8000-000000000000', 'center_admin', 'Me')$q$,
  '42501', 'nobody can give themselves a membership from the browser');

:anon
select test.fails('select count(*) from students', '42501', 'signed-out visitors cannot read students at all');
select test.fails('select count(*) from progress_notes', '42501', 'signed-out visitors cannot read notes at all');

:owner

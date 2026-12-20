-- Review finding S-04 (links that never expire): parent invite links are single-use,
-- expire, work only for the invited email, and the raw token is never stored.
\ir _people.sql

create temporary table invite_token (token text);
grant all on invite_token to authenticated;

:tutor_a1
select test.fails($q$select create_parent_invite('51000000-0000-4000-8000-000000000001', 'parent.one@example.com')$q$, '42501', 'tutors cannot invite parents');

:admin_b
select test.fails($q$select create_parent_invite('51000000-0000-4000-8000-000000000001', 'parent.one@example.com')$q$, '42501', 'an admin cannot invite a parent to another center''s student');

:admin_a
select test.fails($q$select create_parent_invite('51000000-0000-4000-8000-000000000001', 'parent.one@example.com', interval '30 days')$q$, '22023', 'invites cannot last longer than 7 days');
insert into invite_token select create_parent_invite('51000000-0000-4000-8000-000000000001', 'Parent.One@example.com');
select test.ok((select token ~ '^[0-9a-f]{64}$' from invite_token), 'the invite token is 256 random bits');
select test.fails('select token_hash from parent_invites', '42501', 'not even an admin can read token hashes back');
select test.ok((select count(*) from parent_invites where used_at is null and expires_at > now()) = 1, 'the admin can see the pending invite');

:owner
select test.ok(not exists (select 1 from parent_invites i, invite_token t where i.token_hash::text like '%' || t.token || '%'), 'the raw token is not stored');
select test.ok((select count(*) from parent_invites i, invite_token t where i.token_hash = sha256(convert_to(t.token, 'UTF8'))) = 1, 'only the SHA-256 hash of the token is stored');

:parent
select test.ok((select count(*) from students) = 0, 'before accepting, the parent sees no student');

:outsider
select test.fails($q$select accept_parent_invite((select token from invite_token))$q$, '22023', 'a forwarded link does not work for a different email');

:parent
select test.fails($q$select accept_parent_invite('not-a-real-token')$q$, '22023', 'a made-up token gets the same generic error');
select test.ok((select accept_parent_invite(token) from invite_token) = '51000000-0000-4000-8000-000000000001', 'the invited parent can accept the link');
select test.ok((select array_agg(first_name) from students) = array['Mia'], 'the parent now sees their own child, and only that child');
select test.ok((select count(*) from reports) = 1 and (select count(*) from storage.objects) = 1, 'the parent can read their child''s report and its file');
select test.ok((select count(*) from progress_notes) = 0, 'parents do not see tutors'' internal notes');
select test.fails($q$select accept_parent_invite((select token from invite_token))$q$, '22023', 'the same link cannot be used twice');

-- Expiry: issue a new invite, then age it past its expiry time.
:admin_a
truncate invite_token;
insert into invite_token select create_parent_invite('51000000-0000-4000-8000-000000000002', 'parent.one@example.com');
:owner
update parent_invites set expires_at = now() - interval '1 minute' where student_id = '51000000-0000-4000-8000-000000000002';
:parent
select test.fails($q$select accept_parent_invite((select token from invite_token))$q$, '22023', 'an expired link no longer works');

-- Re-issuing cancels the older unused link.
:admin_a
truncate invite_token;
insert into invite_token select create_parent_invite('51000000-0000-4000-8000-000000000002', 'parent.one@example.com');
create temporary table first_token as select token from invite_token;
grant all on first_token to authenticated;
truncate invite_token;
insert into invite_token select create_parent_invite('51000000-0000-4000-8000-000000000002', 'parent.one@example.com');
:parent
select test.fails($q$select accept_parent_invite((select token from first_token))$q$, '22023', 'sending a new invite cancels the old unused one');
select test.ok((select accept_parent_invite(token) from invite_token) = '51000000-0000-4000-8000-000000000002', 'the newest invite still works');

:anon
select test.fails($q$select accept_parent_invite('x')$q$, '42501', 'signed-out visitors cannot redeem invites');

:owner

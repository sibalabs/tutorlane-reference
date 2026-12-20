-- Append-only audit log.
--
-- Review finding S-05: progress notes could be edited with no record of who changed what,
-- which matters when a parent or school disputes a note. Here a trigger records every insert,
-- update and delete on students, notes and assignments, with the old and new values.
-- Nobody can edit or delete the log through the API, and a trigger refuses UPDATE, DELETE and
-- TRUNCATE even for the table owner, so a later bug cannot quietly rewrite history.

create table public.audit_log (
  id         bigint generated always as identity primary key,
  center_id  uuid not null,                 -- no foreign key: the log outlives a removed center
  actor_id   uuid,                          -- null when a script or migration made the change
  table_name text not null,
  row_id     uuid not null,
  action     text not null check (action in ('insert', 'update', 'delete')),
  old_row    jsonb,
  new_row    jsonb,
  at         timestamptz not null default now()
);
create index audit_log_center_at_idx on public.audit_log (center_id, at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id);

create function app.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (center_id, actor_id, table_name, row_id, action, old_row, new_row)
  values (
    (rec ->> 'center_id')::uuid,
    auth.uid(),
    tg_table_name,
    coalesce((rec ->> 'id')::uuid, (rec ->> 'student_id')::uuid),
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

create trigger audit_students after insert or update or delete on public.students
  for each row execute function app.write_audit();
create trigger audit_progress_notes after insert or update or delete on public.progress_notes
  for each row execute function app.write_audit();
create trigger audit_tutor_assignments after insert or update or delete on public.tutor_assignments
  for each row execute function app.write_audit();

create function app.refuse_audit_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'the audit log is append-only' using errcode = '42501';
end $$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function app.refuse_audit_change();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function app.refuse_audit_change();

alter table public.audit_log enable row level security;
create policy "admins read their center's log"
  on public.audit_log for select to authenticated
  using (center_id = app.current_center() and app.is_center_admin());

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

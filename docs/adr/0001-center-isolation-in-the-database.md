# 1. Keep centers apart in the database, not in each route

**Status:** accepted

## Context
Tutorlane serves many tutoring centers from one database. In the reviewed codebase every API route
added its own `where center_id = ...` filter. One route forgot, and any signed-in user could download
another center's student reports (review findings S-01 and S-03). Every new feature, including the
planned parent portal, would have the same chance of repeating that mistake.

## Decision
Access is enforced by Postgres row-level security on every table that holds center data.
Policies are built from a few helpers in a private `app` schema (`current_center()`,
`is_center_admin()`, `can_see_student()`, `is_parent_of()`), so the rule for "who may see this
student" is written once and reused by tables and by file storage.
The app never uses the service-role key. Every query runs as the signed-in person.
Composite foreign keys (`student_id, center_id`) make it impossible to attach a note, assignment,
invite or report to a student from another center, even for scripts that bypass row-level security.

## Consequences
- A query that forgets to filter still returns only the caller's own data. Pages in `src/app`
  deliberately do not filter by center, to show that they don't need to.
- Access rules are tested directly against Postgres (`db/tests/`), on every pull request.
- Policies must be written for each new table. The pull request template asks for it, and a
  table without row-level security has no grants, so it fails closed.
- Security-definer helpers pin `search_path` so they cannot be hijacked.

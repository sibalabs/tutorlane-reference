# 2. Private report files, handed out through 60-second links

**Status:** accepted

## Context
Report PDFs were stored in a public bucket with guessable names (finding S-02), and the download
route did not check the center (S-01).

## Decision
- The `reports` bucket is private, accepts PDFs only, and caps files at 5 MB.
- Every file lives at `<center_id>/<student_id>/<report_id>.pdf`. Storage policies reuse the same
  student-access helpers as the tables, so the file and its database row follow one rule.
- `reports.storage_path` has a CHECK that it matches the row's own center and student.
- The download route first reads the report row as the signed-in person. If row-level security
  hides it, the route answers 404 (not 403, so guessed ids reveal nothing). Only then does it create
  a signed link that lives for 60 seconds.
- Report files have no update or delete policy: a report is a record of what was sent home.

## Consequences
A leaked link stops working within a minute. A tutor reassigned away from a student loses access
to that student's reports immediately, with no extra code.

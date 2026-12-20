# Tutorlane, done right

A reference build of a multi-center tutoring platform: students, session notes, PDF progress reports
and a parent portal. It exists to answer one question for founders who pay outside developers:
**what should the work look like?**

Tutorlane is a made-up company. Siba Labs wrote a [sample independent technical review](docs/sample-technical-review.pdf)
of it, covering billed hours against scope, codebase health and pre-launch security. This repository
is the same product built the way that review recommends. Every finding has a fix here, and every fix
has a test that fails if someone undoes it.

All data in this repository is invented.

## Each review finding, fixed and tested

| Finding | What the review found | What this repo does | Proof |
|---|---|---|---|
| **S-01** Critical | Changing the number in a report link returned other centers' reports | The download route reads the report as the signed-in person; the database decides if it exists for them. Unknown or forbidden ids both get 404 | [`02_reports_and_storage.sql`](db/tests/02_reports_and_storage.sql), [`download/route.ts`](src/app/reports/%5Bid%5D/download/route.ts) |
| **S-02** High | Report PDFs in a public bucket with guessable names | Private bucket, PDFs only, files under `center/student/`, signed links that expire in 60 seconds | [`02_reports_and_storage.sql`](db/tests/02_reports_and_storage.sql) |
| **S-03** High | Every route had to remember its own center filter | Row-level security on every table, built from shared helpers. Pages don't filter by center at all, on purpose | [`01_tenant_isolation.sql`](db/tests/01_tenant_isolation.sql) |
| **S-04** Medium | Password reset links worked forever, more than once | Email links expire in an hour and work once. Parent invites: hashed, single-use, 72 hours, invited email only | [`auth-config.test.ts`](tests/auth-config.test.ts), [`03_parent_invites.sql`](db/tests/03_parent_invites.sql) |
| **S-05** Medium | Edits to progress notes left no history | An append-only audit log of every change, with old and new values. Not even the database owner can edit it | [`04_audit_log.sql`](db/tests/04_audit_log.sql) |
| **S-06** Low | An old cloud key was still in the code history | No service-role key anywhere in the app, `.env` files ignored, and every push scanned for secrets | [`ci.yml`](.github/workflows/ci.yml) |
| **TL-118** | The parent PDF report was copied once per center (46 h billed vs. 18 to 24 h) | One report model and one template; a center's name and color are data | [`reports.test.ts`](tests/reports.test.ts) |
| **TL-130** | The CSV import was rewritten twice and still had no tests for bad files (26 h vs. 10 to 14 h) | Every row is checked before anything is saved, problems are listed by line number, and re-importing the same file is safe | [`import.test.ts`](tests/import.test.ts) |
| **Health** | Tests didn't run before deploys; deploys ran from a laptop | Type check, lint, unit tests, a production build, the database access tests and a secret scan on every pull request | [`ci.yml`](.github/workflows/ci.yml) |

## How it's built

- **Next.js 16** (App Router, server actions) on **Supabase** (Postgres, Auth, Storage).
- **Access lives in the database.** Every query runs as the signed-in person with the publishable key.
  Row-level security decides what comes back, so a page that forgets a filter still can't leak another
  center's data.
- **Three roles:** center admins see their whole center, tutors see only students assigned to them,
  and parents see only their own child's reports (never tutors' internal notes).
- **One rule, reused:** tables and file storage both ask the same question, `app.can_see_student()`.

```
supabase/migrations/   schema, row-level security, audit log, invites, private storage
db/tests/              access tests: try to cross centers, reuse links, edit the log
src/lib/               report model and PDF, storage paths, safe redirects
src/app/               staff pages, parent portal, download route
tests/                 unit tests (Node's built-in test runner)
```

## Decisions

Short records of the choices a reviewer would ask about, and why:

1. [Keep centers apart in the database, not in each route](docs/adr/0001-center-isolation-in-the-database.md)
2. [Private report files, handed out through 60-second links](docs/adr/0002-private-files-and-short-links.md)
3. [One report template for every center](docs/adr/0003-one-report-template.md)
4. [Links that expire: password resets and parent invites](docs/adr/0004-invite-links-and-auth-settings.md)

Before real student data goes in, work through the [launch checklist](docs/launch-checklist.md).

## Run the tests

```bash
npm install
npm run check          # type check, lint, unit tests

# Database access tests need Postgres 15+ (they never touch Supabase):
docker run -d --name tutorlane-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run test:db
```

The database tests build a fresh database for each file from the real migrations, then act as each
invented person: two admins and three tutors across two centers, a parent, a stranger and a
signed-out visitor.

## Run the app

1. Create a Supabase project, then apply the migrations: `npx supabase link` and `npx supabase db push`.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. Add your first center and admin with a short SQL script in the Supabase SQL editor
   (staff accounts are never created from the browser).
4. `npm run dev`

Built by [Siba Labs](https://sibalabs.vercel.app). MIT licensed.

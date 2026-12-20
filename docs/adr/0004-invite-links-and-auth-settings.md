# 4. Links that expire: password resets and parent invites

**Status:** accepted

## Context
Password reset links worked forever and more than once (finding S-04). The parent portal (TL-149)
needs a way to let a parent see their own child's reports, which means another kind of emailed link.

## Decision
**Password resets and sign-in links** use Supabase Auth, configured in `supabase/config.toml`:
links expire after one hour and work once, passwords need at least 12 characters, changing a password
requires a recent sign-in, and refresh tokens rotate. A unit test fails if these settings are loosened.

**Parent invites** are created by a database function that only center admins can call. It returns a
256-bit random token once; only its SHA-256 hash is stored, and not even admins can read the hash back.
A link works once, for the invited email only, and expires after 72 hours (never more than 7 days).
Sending a new invite cancels any unused older one. Every failure returns the same message, so the
response never reveals whether a token exists. Accepting is a button press, not a page load, so email
link scanners can't use the invite up.

## Consequences
A forwarded or leaked invite is useless to anyone else. Parents get read access to reports for their
own child only, never to tutors' internal notes.

# Launch checklist

Work through this before real student data goes in. Items marked (CI) are checked on every pull request.

## Access
- [ ] (CI) Every table with center data has row-level security, explicit grants and a test in `db/tests/`
- [ ] (CI) A second test center exists in the fixtures, and every access test checks it sees nothing
- [ ] Production staff accounts are created by an onboarding script, never from the browser
- [ ] At least two people hold the Supabase owner role; nobody shares a login

## Data and files
- [ ] (CI) The `reports` bucket is private; downloads use 60-second signed links
- [ ] Point-in-time recovery is on, and a restore has been tried once
- [ ] Student data retention period agreed with the founder's counsel (FERPA and state rules)

## Sign-in
- [ ] (CI) Email links expire within an hour; passwords are 12+ characters (`supabase/config.toml`)
- [ ] The production Site URL and redirect URLs are set to the real domain only
- [ ] A custom SMTP sender is configured, so auth emails aren't rate-limited or marked as spam
- [ ] Multi-factor sign-in is on for center admins

## Secrets and releases
- [ ] (CI) Secret scanning passes on the full history
- [ ] Any key that was ever committed has been deactivated at its provider, not just deleted from the file
- [ ] The service-role key is not set anywhere in the app's environment (the app never needs it)
- [ ] Deploys come from `main` after CI passes, never from a laptop
- [ ] Preview and production use separate Supabase projects

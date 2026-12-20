## What this changes

## Why
<!-- Link the issue or the review finding (for example S-03). -->

## How I checked it
- [ ] `npm run check` passes (types, lint, unit tests)
- [ ] `npm run test:db` passes, with a new test if this touches who can see or change data
- [ ] New tables have row-level security and explicit grants
- [ ] No keys, tokens or real student data in the diff

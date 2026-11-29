# Public website release queue

The production site is www.sa7arrepair.com. Use the website repository's
`main` branch for production. Keep the Sa7ar OS queue in its own repository.

Before starting work, verify the Git commit serving production in Vercel and
fetch the production branch. If the live release is ahead of Git or contains
local-only work, recover that work into Git before publishing a newer release.
Preserve the original local workspace if it has pending changes.

Before release, review the full diff from the live commit, run the production
build, and verify individual sign-in, super-admin Users access, staff product
and repair case editing, and R2 image delivery. Run writes only against an
isolated test database. Verify a current database backup and its restore.
After release, record the commit serving production and refresh the local
baseline by fast-forwarding it to that commit.

## Pending

- Ready for release after backup review: restore individual website accounts
  and the super-admin Users page from the earlier local implementation. Uses
  the account schema already present in production. No database migration.

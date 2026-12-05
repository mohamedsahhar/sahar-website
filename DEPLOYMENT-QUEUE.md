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

## Release batches

### Readable POS Shop URLs

- Generate unique title-based slugs for new POS listings. Redirect retired generated POS slugs to the same linked listing. Verified concurrent publication, republishing and 308-to-200 on the isolated Shop copy. No migration.

### Optional Shop edit categories

- Save edits with category and subcategory blank, preserving saved classification and public URLs. Signed-in local mobile save and public URL checks passed.

### Link existing Shop products to POS

- Add authenticated, conflict-safe linking on existing listing IDs. Local integration, role checks, original public URL, production build and fresh encrypted Shop restore passed. No migration.

### Repair case public URLs

- Generate concise English case links and keep bilingual titles. Preserve the Dyson V11 legacy URL with a permanent redirect. Production build and local exact-link 308-to-200 check passed. No database migration.


### Clear filters on the public website and admin

- Add Clear filters beside Shop and Devices controls, use the shared label on Repair Cases, and add resets to Products, Categories, and Subcategories in the website admin.
- Production build passed. Shop, Devices, and signed-in admin reset checks passed at desktop and 390 px using the isolated restored website database. No database changes in this release.


### POS-backed Shop listings

- Accept selected POS products and display their category paths with optional child categories. Preserve existing listing URLs.
- Resolve Main Store stock from Sahhar OS when available. Show Confirm availability if the source is unreachable.
- Local production build, isolated schema update, publish/update/unpublish smoke checks and a verified encrypted backup restore passed. Deploy the Shop database change and website before Sahhar OS.

### Stage 1 website connection

- Enable the authenticated connection from Sa7ar OS to the existing website catalog and marketing cases. Preserve standalone website admin access and public pages.
- Uses a production-only secret shared with Sa7ar OS. No database migration.

### Website staff sign-in and Users

- Restore individual website accounts and the super-admin Users page from the
  earlier local implementation. Uses the production account schema as it exists.
- Verified encrypted database restores and R2 photo recovery. Passed the
  production build, staff and super-admin sign-in, Users permissions, and
  product and repair creation against an isolated test database.

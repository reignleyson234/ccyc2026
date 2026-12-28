# ECO NA! Cebu City Youth Leaders Congress 2026 · Operations V2

This update preserves the existing homepage, official logos, D1 database and Worker installation. It upgrades the administrator dashboard and participant portal without requiring email delivery. The replacement certificate artwork is the supplied unsigned V2 image; upload the signed version before releasing certificates.

**Existing installation:** follow `UPGRADE_FROM_V1.md`. Keep your existing `wrangler.jsonc` (especially the actual D1 database ID), runtime secrets and production data. Do not create a new database. The update intentionally omits `wrangler.jsonc`.

## Event workflow

1. Import actual Google Form XLSX/CSV responses through Applications, add participants manually, or accept final submissions through the website. Names are normalized to uppercase; duplicate emails or matching names and phones are skipped. Review suspected duplicate organization spellings separately and merge only after checking. Multiple legitimate delegates from the same organization are retained.
2. Approve participants individually or select multiple pending rows for bulk approval. The participant can check their status from the portal. For imported and manually added records, privately distribute their access slip or access-slip CSV. Do not publish that CSV.
3. Participants verify their short reference `CCYC2026-XXXX`, registered phone or registered email plus their private verification key. The key is necessary because a short reference, phone or email alone is insufficient proof of identity. Existing long access codes remain valid. Participants review their profile once; the server remembers their review. New devices require authentication again, but not another profile review.
4. Enable QR scanning in settings. Admin or volunteer scans the branded attendance QR or enters the pass code; a valid scan immediately records and approves attendance without a second review. Duplicate scans preserve the initial time. Admin can also record or correct attendance manually.
5. In Certificate templates, upload the signed artwork as an image and adjust the name position using the preview. Select it and explicitly mark it ready. Enable scheduled release or activate the administrator override to release immediately. The override bypasses the date, not the approved-registration, recorded-attendance or template-readiness requirements. Previously issued certificates retain their artwork version.
6. Participants see registration, check-in time and certificate status. An eligible participant can generate their PDF without email. Public certificate references are separate from login credentials. Revoking a certificate invalidates its reference; restoring attendance allows a new issue. Previously downloaded PDFs cannot be remotely deleted.
7. Reports: filter by status, organization and attendance; sort; export PDF, Excel, CSV or Word. The PDF includes the event banner and paginated table. Organization management flags similar names and provides a reviewed merge function. Deleting a participant permanently deletes their live record and portal access; old exported copies and provider backups may remain. Use the attendance reset action if the registration should be retained.
8. Volunteers have individual names, customizable passwords (minimum 8 characters), and limited scanner privileges. The administrator can reset passwords or disable accounts.

## Registration controls
The Google pre-form link/embed and final participant registration are independently enabled. Both disabled means registration is closed on this website. To stop submissions made directly to the Google Form URL, also turn off accepting responses in Google Forms.

## Data protection
The real spreadsheet is not bundled or preloaded. Import it privately through the authenticated dashboard. Never put a `.dev.vars`, password, private access slips, personal records or database exports in GitHub. Use a private repository to protect private certificate artwork. Runtime secrets belong in Cloudflare's **Runtime variables and secrets**, not only Build variables. Change any credentials previously exposed in chat/screenshots.

## Local verification
`npm ci`, `npm run build`, `npm test`. The tests use isolated temporary D1 databases. `npm run build` builds the bundled browser dependencies. No test records are written to the live database.

For a completely new installation only, configure your own Wrangler file with `name`, `main: src/worker.mjs`, D1 binding `DB`, static assets binding `ASSETS`, and a Data rule for `**/*.webp`; initialize `schema.sql`. Existing installations must retain their working configuration and use the additive migration instead.

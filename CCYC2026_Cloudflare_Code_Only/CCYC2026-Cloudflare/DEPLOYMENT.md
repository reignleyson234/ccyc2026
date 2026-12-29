# V3 UPDATE — Cloudflare + GitHub (no VS Code)

## 1. Update the existing database first
1. Cloudflare dashboard → Storage & databases → D1 → ccyc2026 → Console.
2. Enter /tables. If ccyc_v2_settings and ccyc_portal are present, you are on V2. Otherwise run migration-v2.sql first (this migrates the existing attendance and original template state).
3. Open migration-v3.sql with Notepad. Copy the six SQL statements and execute them individually in order, each ending in a semicolon. This is additive and safe to repeat. Do not run DROP, DELETE or reset the database.
4. Enter /tables again. Confirm ccyc_v3_profile, ccyc_v3_permissions, ccyc_eval_form, ccyc_eval_responses exist. Existing registrations, check-ins, codes, templates and volunteer accounts are preserved.
5. Optional but recommended: enter /bookmark before migration and privately export a current participant backup.

## 2. Update the correct GitHub folder
Download and extract the ZIP. Open reignleyson234/ccyc2026 in GitHub, on main, then open:
CCYC2026_Cloudflare_Code_Only/CCYC2026-Cloudflare

This folder must be the same one containing package.json, public, private, src, scripts, and wrangler.jsonc, as already configured in Cloudflare. If your current path differs, use its existing configured root directory.

Click Add file → Upload files. In Windows File Explorer, open the extracted CCYC2026-V3-UPDATE folder. Drag the CONTENTS into GitHub's upload area, including all four directories (public, src, scripts, private). Do not upload the enclosing folder itself or the ZIP. Check the uploaded file list for actual nested files:
- public/evaluation.html
- public/congress-fields.js
- public/admin.js
- public/participant.js
- src/worker.mjs
- src/export-tools.mjs
- scripts/build.mjs
- private/certificate.webp
- migration-v3.sql
If GitHub's upload picker only accepts files, drag folders from File Explorer directly into the upload area. GitHub accepts at most 100 files per web upload; split into groups if necessary. Commit all groups before verifying the final deployment. Do not delete existing directories or the configured wrangler.jsonc. That file is intentionally absent from the update.

Commit with message "CCYC2026 V3 — evaluation and inventory". Keep the previous commit so it can be restored if needed.

## 3. Cloudflare build and check
Workers & Pages → ccyc2026 → Deployments.
Wait for the latest main build with your V3 commit message to succeed. Keep the existing:
- Build: npm run build
- Deploy: npx wrangler deploy
- Root: CCYC2026_Cloudflare_Code_Only/CCYC2026-Cloudflare (or your already-working configured directory)
- D1 binding: DB → ccyc2026
- Runtime secrets: ADMIN_EMAIL and ADMIN_PASSWORD
Do not reveal the admin password or put it in GitHub.

Open https://ccyc2026.ccydo.workers.dev/admin.html and press Ctrl+F5. Sign in. Confirm the new sidebar items: T-shirt inventory, Evaluation builder, Evaluation reports. Check existing records remain visible. If the build fails, inspect the latest build log. If the site shows the old layout, verify the new nested files in the configured build directory and that the latest main commit is actually deployed.

## 4. Prepare for event day
- Evaluation builder: add and edit questions. Choose Rating 1–5, Frequency, Custom choices or Written response. Save draft while finalizing. Select Publish & open when final. Participants with valid attendance can answer only the current published form. Old responses are preserved by version.
- Volunteer accounts: Permissions → choose allowed capabilities → Save. The volunteer signs in again.
- T-shirt inventory: select All registered, Approved or Present and download PDF, Excel or CSV. Review missing shirt sizes; XXL and 2XL are separate options by request.
- Certificate templates: upload the final authorized signed image, align participant name and mark Ready. The current supplied template remains unsigned unless replaced.
- Release settings: schedule or override release. Even override requires valid attendance, completed evaluation and ready template.
- Imported participants: provide each person's short access code privately. Their existing registered mobile number is their second login field, no separate key. Correct missing numbers through Applications.
- Run a complete test using an authorized test participant: register, approve, review details, scan/check in, answer evaluation, download and open certificate PDF. Try a report PDF. Remove the test participant afterward. Actual camera availability, browser downloads and AirDrop should be checked on event devices.

## 5. Backup / rollback
Revert the GitHub commit if you need the prior application. V3 adds tables and does not overwrite existing participant registrations, attendance or certificate settings during migration. A prior app version will not enforce V3 evaluation requirements, so keep release disabled during any rollback. Never restore the whole D1 database unless intentionally restoring to a backup point, since it would remove later data.

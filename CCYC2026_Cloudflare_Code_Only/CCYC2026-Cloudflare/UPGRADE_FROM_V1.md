# Update your existing CCYC2026 website on Cloudflare (no VS Code needed)

This archive is an update, not a new website. Preserve your D1 data, Worker, secrets and URL.

## 1. Before the update: protect the existing data
- In your GitHub repository, make sure you are on the main branch. Keep the old commit available to revert. Make the repository private before uploading private certificate artwork.
- In Cloudflare, open D1 database `ccyc2026` > Console. Optionally enter `/bookmark` to retain the Time Travel bookmark and export a copy of your current participants using the existing admin portal. Keep any exports private.
- Do not delete the database, re-create it, or change its ID.

## 2. Apply the additive D1 upgrade
- Open `migration-v2.sql` from this archive (or the separately supplied SQL file).
- In the same production D1 Console, paste and execute its SQL statements one at a time, in their listed order. Each ends at a semicolon. This creates four V2 tables and an index, marks prior valid unreviewed check-ins approved, and uppercases unissued names. Already issued certificates and explicitly rejected attendance remain intact.
- To verify, run `/tables`. You should see `ccyc_v2_settings`, `ccyc_portal`, `ccyc_portal_sessions`, `ccyc_templates` in addition to existing tables. Do not run any DROP or DELETE commands.

## 3. Upload the update to your existing GitHub project
- Extract the ZIP.
- Open `reignleyson234/ccyc2026` > main. Navigate to the exact existing folder containing `package.json`, `public`, `src`, and `wrangler.jsonc`. Based on your previous setup that folder is `CCYC2026_Cloudflare_Code_Only/CCYC2026-Cloudflare`.
- Choose Add file > Upload files. Drag the **contents** of `CCYC2026-V2-UPDATE` into that existing folder (not the enclosing update folder). Commit the changes to main. If uploading in groups, commit after all files are uploaded or wait for the last build before using the site. Ensure the new `private`, `public`, `scripts` and `src` files are inside the existing project folder.
- IMPORTANT: leave your existing `wrangler.jsonc` alone. It has your production D1 ID. The update intentionally does not contain it. Keep the existing Worker Runtime variables and secrets (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) and D1 binding `DB`.
- Your existing Cloudflare build settings should remain: build command `npm run build`, deploy command `npx wrangler deploy`, root directory = the existing nested project folder above.

## 4. Confirm the build and sign in
- Workers & Pages > ccyc2026 > Deployments. Wait for the new GitHub build/deploy to succeed. If it fails, open its build log instead of creating another Worker.
- Open the existing URL (at the last known setup, https://ccyc2026.ccydo.workers.dev/). Go to `/admin.html` and sign in using your existing runtime credentials. Refresh with Ctrl+F5. Confirm existing records and counts are present.
- Verify that the Worker still shows the D1 `DB` binding and `ASSETS` binding. Do not share a newly generated admin password publicly.

## 5. Configure the event in the dashboard
- **Applications:** Import CSV / Excel supports the exact Google Form headers in your actual response workbook. It previews the row count, maps the headers, skips duplicates, and lets you approve imported records. No real responses were embedded in the source.
- **Access slips:** Distribute codes and private keys directly and privately. The short code is the visible ID; registered email/phone are alternate identifiers, not authentication by themselves. No automatic emailing or OTP service is required.
- **Organizations:** inspect similar names, merge variants into the intended official name. Do not merge unrelated groups. Report exports use the current filters.
- **Settings:** control Google pre-form, final portal and QR scanning independently. Enable or disable release and set the scheduled release time. Admin override skips the schedule, but still requires attendance and an approved template.
- **Certificate templates:** the new supplied unsigned template is the initial V2 draft. Upload the signed version when available, preview the name on its line, select it and mark ready. The application does not fabricate signatures. No certificate is newly issued from an unready template.
- **Participants:** check the portal on a phone; verify the access slip, confirm the profile once, download the QR, scan it using an authorized account, check attendance, and test release using an authorized test account before public event use. Remove your own test participant afterward.

## 6. Restore if necessary
If the new application fails, revert the GitHub update and redeploy the previous code. The additive tables do not prevent V1 from operating. Migration intentionally changes prior unreviewed check-ins to valid and normalizes unissued names, so a code-only revert does not reverse these data changes. Use your backup / D1 Time Travel only if you deliberately want to restore an earlier database snapshot; this also removes later changes. Never restore production casually.

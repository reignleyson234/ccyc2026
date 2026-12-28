# ECO NA! Cebu City Youth Leaders Congress 2026
## Cloudflare Workers + D1 — code-only certificate edition

A deployable, animated congress website with the original provided logos and certificate artwork, a protected operations dashboard, and a shared persistent D1 database. The certificate uses the original artwork and Paolo Martin Saberon's supplied signature; only the registered name and a separate public verification reference are added.

**No email delivery or SMTP service is required.** The email field remains registration/contact information and a duplicate-registration check. No email is automatically sent.

See **DEPLOYMENT.md** for the exact free-tier setup steps. Do not upload this ZIP to Netlify; deploy with Wrangler from the extracted folder.

### Daily workflow
1. A participant submits the website registration and saves the private 32-character access code. Google Form/onsite applicants are imported/added by the admin; use **Applications → Manage → Get private access code** to privately share a slip with them.
2. The admin approves the registration. The participant verifies their private code on the participant portal and can save their attendance QR pass.
3. The admin enables scanning in Release settings. An authorized volunteer or admin scans the QR (or types the QR pass code). A valid scan immediately records attendance. Repeated scans do not overwrite the original check-in.
4. The admin approves attendance in the Attendance screen. The system does not treat a scan as certificate approval.
5. The admin enables certificate release and sets its date/time (earliest December 31, 2026 at 3 PM PHT). The portal unlocks only when all conditions are satisfied.
6. The participant visits /participant.html, verifies the private code, and selects Generate certificate PDF. No need to wait for an email. The admin can also generate an eligible participant's PDF.
7. Anyone with an issued certificate's separate reference (or QR printed on the PDF) can check the associated record at /verify.html. The private access code never appears on the PDF.
8. Admin can revoke an incorrect certificate, correct attendance/name, approve attendance again and reissue with a new reference. The old reference becomes invalid.

### Included
- Mobile-friendly animated glassmorphism public site and full admin workspace.
- Direct registration, original Google Form embed/link, CSV import with field mapping.
- Shared D1 registration database, unique QR passes, role-based staff access, real-time-by-refresh counts.
- Admin-only attendance and registration decisions; unique generated volunteer passwords, reset/disable.
- CSV, XLSX (Excel) and DOCX (Word/Google Docs-compatible) reports.
- Gated original certificate artwork, personalized PDF and separate authenticity lookup.
- Audit records, release controls, limited attempts for anonymous actions and logins.

### Tests
`npm test` runs an isolated Miniflare/D1 workflow test. It does not touch production.
`npm run build` bundles scanner, QR, PDF and report libraries into static assets.
`npm run deploy` deploys after the D1 ID and remote schema are configured.

Heavy PDF, QR and document work runs in the user's browser rather than consuming the Worker free CPU allowance. A PDF is not a digital signature and could be edited after download; check the publicly verifiable reference and matching name. The deployment account, custom domain, production load and camera permissions must be verified by the organizer. No test participant is inserted into the production database.

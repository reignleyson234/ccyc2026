# ECO NA! · Cebu City Youth Leaders Congress 2026 — V3

Production-source update for the existing Cloudflare Worker and D1 database. Keep your existing Worker URL, D1 database ID, secrets and participant records. This is not a new hosting project. The supplied event logos/banner and unsigned certificate template are preserved.

## New features
- Short access code (full CCYC2026-XXXX or four-character suffix) + registered Philippine mobile number. No separate verification key, email delivery or SMS provider. Code and phone must both match. Existing long tracking codes remain usable with their registered number. Keep short codes confidential.
- Native registration includes all 80 Cebu City barangays (PSA PSGC) and eight requested T-shirt sizes. Existing records without these fields may be completed during the one-time portal review or by an admin. CSV/Excel mapping supports both fields.
- T-shirt inventory shows all, approved or present totals by exact size (XXL and 2XL kept separate) and missing sizes. Download branded PDF summary, Excel or CSV.
- Evaluation builder: editable required/optional questions, rating 1–5, frequency, custom choices, written answers, ordering, draft save, publish, open/close. Publishing creates a version; old responses remain linked and do not need to be re-submitted. Evaluation reports show response counts and percentages per question/version, plus individual answers and PDF/Excel/CSV exports.
- Certificate eligibility is server-enforced: approved registration, valid attendance, evaluation completed, ready certificate template and release schedule/override. On evaluation submission, if already eligible, the PDF prepares automatically, with download and native Share/AirDrop when the browser/device supports PDF file sharing. Otherwise it remains pending. Existing certificate reference verification is preserved.
- Volunteer permissions individually assignable by super admin. Changes revoke existing volunteer sessions; sign in again. Super-admin destructive actions, certificate template/release and permissions remain admin-only.
- Participant status synchronizes to the D1 database; passive portal refresh every 30 seconds when no profile/evaluation form is being edited.
- Existing registration, duplicate prevention, bulk approval, attendance, organization management, certificate templates, reports and light/dark admin theme remain.

## Deployment
See DEPLOYMENT.md. Import migration-v3.sql first using the existing D1 console. If the existing database is still V1, migrate to V2 first with migration-v2.sql. Install the source files inside the exact existing GitHub project folder. This archive omits wrangler.jsonc intentionally; keep the configured production version.

## Data and credentials
Do not upload actual responses, exported access slips, secrets or database backups to a public GitHub repository. Make the source repository private. Use Runtime variables and secrets for administrator credentials. Change any password previously shared in screenshots. The new phone+short-code login is knowledge-based, not SMS verification; share codes privately and correct missing/incorrect phone numbers through the authorized admin.

## Local verification
Run npm ci, npm run build and npm test. Isolated Miniflare D1 tests use synthetic records only and do not touch production. See TEST-RESULTS.md.

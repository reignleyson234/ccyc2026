# V3 verification
- Build: npm run build compiles QR, PDF, XLSX, DOCX, CSV browser bundles.
- Isolated D1 automated integration test: migration from V1 and V2, repeat migrations, retention of legacy records, short-code/phone verification, invalid barangay/missing size rejection, approval, one-time review, QR auto-validation, duplicate scanning, template readiness gate, evaluation publication and required answers, one submission per participant, immutable question versions, evaluation report, volunteer authorization/session revocation, certificate gate, verification, import duplicate filtering, deletion, access rotation and manual attendance.
- Source syntax checks run for worker and frontend scripts.
- Browser-based end-to-end smoke test could not run because the local Chromium executable was unavailable. Camera, native PDF sharing/AirDrop and live hosted UI still require event-device verification after deployment.
- The supplied certificate artwork is unsigned. No signatures were fabricated. Upload and authorize the signed final artwork before release.

- Wrangler deployment dry-run: passed, with test D1 ID and assets binding; did not deploy or modify production.

# CHEFNAVI — Final Release Checklist

- [x] **Phase 12:** `mongoose@9.13.6` (`mongodb@7.9.1`), `0` production vulnerabilities (`npm audit --omit=dev`)
- [x] **Phase 13:** `tests/browser.test.js` 3/3 consecutive passes
- [x] **Phase 14:** Optional Upstash Redis REST rate limiting (`middleware/security.js`)
- [x] **Phase 15:** Dry-run & idempotent migration verified (`scripts/migrate-delivery.js`)
- [x] **Phase 16:** `npm run lint` (0 errors, 0 warnings), `npm run build` (clean), `npm test` (27/27 pass)
- [x] **Phase 18:** `package.json` `engines.node = "24.x"`, `npm ci --dry-run` clean, no tracked secrets
- [ ] **Approval Checkpoint 1:** Commit & push `fix-production-remediation` to `origin`
- [ ] **Approval Checkpoint 2:** Configure Staging Atlas DB & Vercel Preview env vars (`STAGING_ENVIRONMENT_REPORT.md`)
- [ ] **Approval Checkpoint 3:** Seed/migrate staging DB (`STAGING_DATABASE_REPORT.md`)
- [ ] **Approval Checkpoint 4:** Deploy Vercel Preview & execute Phase 21–22 live staging checks + Lighthouse
- [ ] **Final Production Release:** User sign-off before any merge to `main` or production migration

# CHEFNAVI — Remaining Issues & Post-Deploy Items

**Date:** 2026-12-25  

---

## 1. Resolved Since Phase 11
- **`REM-001` (Resolved):** `tests/browser.test.js` stabilized and passed **3 consecutive runs** (`task-501`) plus full `npm test` (`task-518`).
- **`REM-002` (Resolved):** Upgraded `mongoose` `8.24.15 → 9.13.6` (`mongodb@7.9.1`), updated `{ new: true }` → `{ returnDocument: 'after' }`; `npm audit --omit=dev` now reports **0 vulnerabilities**.
- **`REM-004` (Resolved):** Added optional `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` shared rate-limiting store in `middleware/security.js`.

## 2. Pending User Approval (Cannot Execute Without Staging/Prod Access)
- **`REM-003` (Pending Approval):** Production DB migration (`audit/DATABASE_MIGRATION_PLAN.md`) has not been executed against live MongoDB Atlas. Live `/api/restaurants` will continue returning `pickupLocation: { lat: null, lng: null }` until approved migration/deploy runs.
- **`REM-005` (Pending Deploy):** Live Vercel cold-start TTFB and Lighthouse scores will be measured on staging/production after approved deployment (`audit/STAGING_DEPLOYMENT_PLAN.md`).
- **Dev-only advisories:** 3 transitive advisories remain in `mongodb-memory-server@10.4.3` (`devDependencies` only — never included in production deployments).

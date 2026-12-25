# CHEFNAVI — Dependency Upgrade Report (`REM-002`)

**Branch:** `upgrade-mongoose-9` (merged into `fix-production-remediation`)  
**Runtime:** Node.js `v24.15.0` (compatible with Mongoose 9 `engines: >=20.19.0` and Vercel Node 20/22/24)  
**Date:** 2026-12-25  

---

## 1. Advisory Details Investigated
`npm audit --omit=dev --json` identified 3 advisories on `mongodb@6.20.0` (transitive under `mongoose@8.24.15`):
1. **`GHSA-qmhq-mh7j-xr7c`** (Critical, `mongodb >=3.3.3 <7.8.0`): MongoDB Node.js driver SRV validation can redirect database traffic outside the expected domain.
2. **`GHSA-77w5-j825-v4qm`** (High, `mongodb >=6.11.0 <6.22.0`): MongoDB Node.js driver timeout can expose other users' database replies.
3. **`GHSA-c5cf-gf4q-92vj`** (Moderate, `mongodb >=6.7.0 <7.9.0`): OIDC `ENVIRONMENT` confusion bypasses `ALLOWED_HOSTS` and leaks human-callback bearer tokens.

---

## 2. Before / After Dependency Versions & Audit Counts

| Package / Metric | Before | After |
|---|---:|---:|
| `mongoose` | `8.24.15` | **`9.13.6`** |
| `mongodb` (under `mongoose`) | `6.20.0` | **`7.9.1`** |
| `xlsx` | `0.18.5` (High) | **Removed** (replaced with formula-safe CSV) |
| `npm audit --omit=dev` | 5 vulnerabilities (2 Critical, 1 High, 2 Moderate) → then 2 Critical | **`found 0 vulnerabilities`** |

---

## 3. Codebase Compatibility & API Updates
- Inspected all models, hooks (`models/Restaurant.js:31` synchronous `pre('validate')`), geospatial queries (`$geoNear` / `2dsphere`), aggregations, and CRUD routes.
- Replaced deprecated Mongoose `{ new: true }` option with `{ returnDocument: 'after' }` across `routes/adminRoutes.js`, `routes/customerRoutes.js`, `routes/deliveryRoutes.js`, `routes/dishRoutes.js`, `routes/orderRoutes.js`, `routes/restaurantRoutes.js`, `services/delivery.js`, `services/dispatch.js`, and `services/refunds.js`.
- Verified `npm test` (27/27 passing) with zero Mongoose deprecation warnings.

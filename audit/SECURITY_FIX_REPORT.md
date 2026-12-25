# CHEFNAVI — Security Fix Report

**Branch:** `fix-production-remediation`  
**Date:** 2026-12-25  

---

## 1. Dependency Security (`SEC-001`)
- **Removed `xlsx` (High: Prototype Pollution & ReDoS, no upstream patch):** Uninstalled `xlsx` and replaced `/api/admin/orders/export/excel` in `routes/adminRoutes.js` with a zero-dependency RFC 4180 CSV exporter (`csvCell`) that neutralizes CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`). Updated `src/api.js` download filename to `chefnavi-orders.csv`.
- **Resolved `uuid` / `gaxios` (Moderate):** Fixed via `npm audit fix` (no `--force`).
- **Remaining `mongoose` -> `mongodb` (2 Critical advisories):** `npm audit --omit=dev` reports that patching `mongodb` requires `npm audit fix --force` (`mongoose@9.13.6`, a major breaking version bump). Kept `mongoose@^8.9.5` per strict rule against blindly running `--force`; documented in `REMAINING_ISSUES.md` for planned major-version testing.

## 2. Mass-Assignment Protection (`SEC-002` / `BUG-009`)
- **Modified files:** `routes/dishRoutes.js`, `routes/adminRoutes.js`, `tests/security.test.js`
- **Fix:** Added explicit field whitelisting (`pickDish` and `pickFields`) for Dish, Restaurant, Category, DeliveryPartner, and Coupon CRUD endpoints. Server-controlled fields (`rating`, `reviewCount`, `earnings`, `completedDeliveries`, `owner`, `user`) cannot be injected via request bodies.
- **Verification:** Added automated regression test in `tests/security.test.js`.

## 3. Customer Profile & Review Hardening (`SEC-004`)
- **Modified files:** `routes/customerRoutes.js`, `tests/remediation.test.js`
- **Fix:**
  - `PUT /api/customer/profile`: Validates `avatar` (`https?://` URL `<=500` chars or `data:image/(jpeg|png|webp);base64,...` `<360KB`) and clamps `name`/`phone`/`address` lengths and `gender` enum.
  - `POST /api/customer/reviews`: Validates `rating` (`1..5`), verifies `orderId` ownership and `status: 'Delivered'` (or at least one delivered order when `orderId` is omitted), returning `403` otherwise.
- **Verification:** `tests/remediation.test.js` verifies `javascript:` avatar returns `400` and unverified review returns `403`.

## 4. CORS & Rate Limiting Review (`SEC-003`)
- API routes (`/api/*`) enforce strict `ALLOWED_ORIGINS` (`CORS_ORIGIN`, `VERCEL_URL`, `VERCEL_BRANCH_URL`) with `credentials: true` and HTTPS enforcement in production.
- **Serverless Rate-Limiting Note:** `express-rate-limit` in `middleware/security.js` uses an in-memory store per serverless instance; across multiple concurrent Vercel instances, rate limits are per-instance rather than globally shared (documented in `REMAINING_ISSUES.md`).

# CHEFNAVI — Fresh Production Initialization Report (Phase 24.6)

**Database:** `chefnavi_production` (Cluster `chefnavi.0dxrpnd.mongodb.net`)  
**User:** `chefnavi_production_user` (`readWrite@chefnavi_production`)  
**Git Branch:** `fix-production-remediation`  
**Date:** 2026-12-26  

---

## 1. Initialization Summary (`scripts/init-production-db.js`)
- **Preflight Checks:**
  - `.env.production-fresh` confirmed ignored by `.gitignore:54` (`.env*`).
  - `ADMIN_BOOTSTRAP_PASSWORD` validated at `32` bytes (`12–72` byte policy enforced; initial 7-char password was rejected cleanly without modifying any security guard).
- **Idempotency & Index Verification (`task-848`):**
  - Initial `Model.init()` skipped indexes under `autoIndex: false, autoCreate: false`; updated `init-production-db.js` to explicitly run `createCollection()` + `syncIndexes()`.
  - Verified **`17` collections** and **`27` custom indexes** (excluding `_id_`) created in `chefnavi_production`:
    - `restaurants`: `branchCode_1`, `geo_2dsphere` (`docs=0`)
    - `deliverypartners`: `geo_2dsphere_status_1` (`docs=0`)
    - `orders`: `orderNumber_1`, `checkoutKey_1`, `gatewayOrder_1`, `pickupLocation_2dsphere_status_1_deliveryPartner.partnerId_1`, `deliveryLocation_2dsphere`, `activeRider_1`, `paymentId_1`, `deliveryPartner.partnerId_1_status_1_completedAt_-1` (`docs=0`)
    - `deliveryoffers`: `rider_1_order_1_round_1`, `rider_1_state_1_expiresAt_1`, `order_1_round_1_expiresAt_1` (`docs=0`)
    - `dishes`: `slug_1`, `name_text_description_text_tags_text` (`docs=0`)
    - `categories`: `name_1`, `slug_1` (`docs=0`)
    - `coupons`: `code_1` (`docs=0`)
    - `carts`: `user_1` (`docs=0`)
    - `checkoutattempts`: `gatewayOrder_1`, `expiresAt_1` (`docs=0`)
    - `otpverifications`: `expiresAt_1` TTL (`docs=0`)
    - `sessions`: `user_1`, `expiresAt_1` (`docs=0`)
    - `auditevents`: `at_1` (`docs=0`)
    - `users`: `email_1` (`docs=1`, 1 active `admin`, bcrypt `$2a$12$` hash)
    - `dispatchsettings`: `docs=1` (`{ _id: "dispatch", radiusKm: 30, countdown: 30, payout: 60 }`)
    - `addresses`, `payments`, `reviews`: `docs=0`
- **Zero Demo Data:** `restaurants`, `dishes`, `categories`, `coupons`, `deliverypartners`, and `orders` all have `docs=0`.
- **Admin MFA Enforcement:** `ADMIN_MFA_REQUIRED=true` in Production (`services/adminLogin.js`).
- **Startup Safety:** `server.js:107-115` skips `seedDatabase()` and `Model.init()` in `NODE_ENV=production`.
- **Isolation Preserved:** `chefnavi_staging` untouched; `chefnavi_production_user` has zero access to `chefnavi_staging`.

---

## 2. Rollback & Legacy Obligations Plan
- **Application Rollback:** Vercel Deployment `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`origin/main` `40b10d5`) remains untouched as instant rollback target.
- **Database Rollback:** Since the original pre-24.5 Production cluster credentials are unavailable, `chefnavi_production` is a clean-slate cutover. Before merging/deploying Production, confirm any outstanding orders or payment/refund obligations from the prior deployment have been reconciled/settled in Razorpay Dashboard.

---

## 3. Remaining Steps (Awaiting Separate Deployment Approval)
1. Update Vercel **Production** `MONGO_URI` to `chefnavi_production` (leaving all 23 Preview variables untouched).
2. Merge `fix-production-remediation` into `main` and deploy Production.
3. Run post-deploy checks (`/api/health`, `/api/health/ready`, admin MFA login, real restaurant onboarding + pickup pin setup, Google OAuth, Razorpay webhook smoke test).

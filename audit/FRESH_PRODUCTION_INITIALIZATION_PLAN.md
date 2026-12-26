# CHEFNAVI — Fresh Production Initialization Plan (Phase 24.5)

**Script:** `scripts/init-production-db.js` (dry-run by default; `--apply` required for writes)  
**Date:** 2026-12-26  

---

## 1. Dry-Run Output (`task-818`, Zero Writes Performed)
- **Target Database:** `chefnavi_production`
- **Models & Collections (17):** `users`, `restaurants`, `dishes`, `categories`, `orders`, `deliverypartners`, `coupons`, `carts`, `addresses`, `reviews`, `payments`, `sessions`, `checkoutattempts`, `otpverifications`, `auditevents`, `deliveryoffers`, `dispatchsettings`
- **Indexes Prepared (27):** Includes `2dsphere` geospatial indexes on `restaurants.geo`, `deliverypartners.geo`, `orders.pickupLocation`, `orders.deliveryLocation`, partial unique `orders.activeRider`, unique `orderNumber`/`checkoutKey`/`gatewayOrder`/`paymentId`/`email`/`branchCode`/`slug`/`code`, and TTL index on `otpverifications.expiresAt`.
- **Mandatory Config Record:** `dispatchsettings` (`_id: 'dispatch'`, `radiusKm: 30, countdown: 30, payout: 60`) via `$setOnInsert` (`dispatchSettingsMissing: true`).
- **Admin Bootstrap:** `existingAdminCount: 0`. When `--apply` is run with `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` (`>= 12` bytes, no hardcoded password), creates the first `admin` user hashed with `bcryptjs` (cost `12`).
- **Demo Data Policy:** **Zero** demo restaurants, dishes, riders, coupons, or fabricated coordinates will be inserted. Real restaurant owners register via `/restaurant`, get admin approval, and set their own real pickup coordinates in **Restaurant Profile**.

## 2. Exact Initialization Command (Pending Approval)
```powershell
$env:ADMIN_BOOTSTRAP_EMAIL = "<your-admin-email>"
$env:ADMIN_BOOTSTRAP_PASSWORD = "<strong-12+-char-password>"
node scripts/init-production-db.js --apply
Remove-Item Env:ADMIN_BOOTSTRAP_EMAIL, Env:ADMIN_BOOTSTRAP_PASSWORD
```
*(Plus `PROD_FRESH_MONGO_URI` loaded from `.env.production-fresh` in-memory.)*

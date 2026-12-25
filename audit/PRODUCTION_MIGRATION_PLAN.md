# CHEFNAVI — Production Migration Plan

**Status:** **PENDING EXPLICIT USER APPROVAL (Production DB `chefnavi` has NOT been modified)**  

---

## 1. Pre-Migration Verification
- Confirm `MONGO_URI` in Vercel **Production** points to the `chefnavi` production database (not `chefnavi_staging`).
- Confirm Production `JWT_SECRET`, `DELIVERY_OTP_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are set in Vercel Production.

## 2. Step-by-Step Production Migration (After Approval)
1. **Create Encrypted Backup First:**
   `MONGO_URI="<prod-uri>" BACKUP_SECRET="<secret>" npm run backup`
2. **Verify Backup Integrity on an Isolated DB:**
   `MONGO_URI="<isolated-recovery-uri>" BACKUP_SECRET="<secret>" npm run restore:test`
3. **Run Migration Dry-Run (Zero Writes):**
   `MONGO_URI="<prod-uri>" node scripts/migrate-delivery.js`
4. **Inspect Dry-Run Output:**
   Confirm `demoRestaurants` only touches `CN-IND-01` / `CN-KOR-02` (if null) and real restaurants with existing coordinates are untouched.
5. **Apply Migration:**
   `MONGO_URI="<prod-uri>" node scripts/migrate-delivery.js --apply`
6. **Verify Production Endpoints After Merge & Deploy:**
   - `GET https://chefnavi.vercel.app/api/health/ready` → `200 { status: "ready", db: "connected" }`
   - `GET https://chefnavi.vercel.app/api/restaurants` → non-null `pickupLocation` and `geo`
   - Test Razorpay webhook delivery in Production (where Deployment Protection is disabled).

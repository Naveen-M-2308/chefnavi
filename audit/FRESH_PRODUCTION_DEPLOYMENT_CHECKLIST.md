# CHEFNAVI — Fresh Production Deployment Checklist (Phase 24.5)

**Do NOT execute until explicit approval is granted.**

1. **Initialize `chefnavi_production` (After Approval)**
   - [ ] Run `scripts/init-production-db.js --apply` with `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PASSWORD` (`>=12` chars).
   - [ ] Verify 17 collections, 27 indexes (`2dsphere` + unique), `dispatchsettings`, and 1 `admin` user exist.

2. **Update Vercel Production Environment Variables (Preserve Preview)**
   - [ ] Set **Production** `MONGO_URI` to the `chefnavi_production` URI (`chefnavi_production_user`).
   - [ ] Confirm Production `JWT_SECRET`, `DELIVERY_OTP_SECRET`, `RAZORPAY_*` (Test Mode initially if desired), `CORS_ORIGIN=https://chefnavi.vercel.app`, `ADMIN_MFA_REQUIRED=true`, `ALLOW_LOCAL_SMS_OTP=false`, `ENABLE_LIVE_REFUNDS=false`, `USE_IN_MEMORY_FALLBACK=false`.
   - [ ] Verify all 23 Preview variables remain untouched.

3. **Merge & Deploy Production**
   - [ ] Merge `fix-production-remediation` (`86f1e55` + `scripts/init-production-db.js`) into `main` and push.
   - [ ] Monitor Vercel Production deployment (`Node 24.x`).

4. **Post-Deploy Verification & Onboarding**
   - [ ] `GET https://chefnavi.vercel.app/api/health` → `200 { status: "ok" }`
   - [ ] `GET https://chefnavi.vercel.app/api/health/ready` → `200 { status: "ready", db: "connected" }`
   - [ ] Sign in at `/admin` with MFA, create real food categories/coupons, approve real restaurant & rider registrations, and confirm restaurant owners set their real pickup entrance coordinates.
   - [ ] Verify Google OAuth login & Razorpay webhook delivery in Production.

5. **Previous Deployment Note & Rollback**
   - [ ] Note: Any pre-existing orders/obligations in the **old** unlocated cluster will not automatically appear in `chefnavi_production`; keep `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`40b10d5`) as the instant Vercel rollback target if needed.

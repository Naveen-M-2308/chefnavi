# CHEFNAVI — Production Operations & Onboarding Guide

**Date:** 2026-12-26  
**Production URL:** https://chefnavi.vercel.app  

---

## 1. Post-Deployment Credential Hygiene
1. After confirming interactive Admin MFA login on `https://chefnavi.vercel.app/admin`, remove `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` from local `.env.production-fresh`.
2. Keep `PROD_FRESH_MONGO_URI` stored only in secure password/secret storage (never commit `.env*` files).
3. In MongoDB Atlas → Database Access, revoke/delete the obsolete temporary `chefnavi_prod_readonly` user.
4. Confirm `.env.production-readonly` is no longer needed locally and remove it if desired.
5. Review previously exposed development credentials (SMTP, Google OAuth secret, Razorpay keys) and rotate if any were ever shared outside private local `.env`.

---

## 2. First Business Onboarding Sequence
1. **Verify Admin Access:** Open `https://chefnavi.vercel.app/admin`, sign in with the bootstrapped admin credentials, and complete the email MFA OTP challenge.
2. **Verify Google OAuth & Maps:** Sign in on `https://chefnavi.vercel.app/` via Google OAuth and test Tamil Nadu address selection on the map picker.
3. **Onboard First Real Restaurant:**
   - Register via `/restaurant` (or Partner Portal).
   - Approve the restaurant in the Admin Panel.
   - Set the verified real pickup address and GeoJSON `[lng, lat]` coordinates.
   - Add genuine categories and dishes and set availability to active.
4. **Onboard Delivery Partners:**
   - Register authorized riders via `/delivery`, approve in Admin Panel, and verify 30 km dispatch radius (`dispatchsettings.radiusKm = 30`).
5. **Verify Razorpay Test Mode End-to-End:**
   - Place one controlled internal test order in Test Mode, verify `https://chefnavi.vercel.app/api/razorpay/webhook` receives `payment.captured` / `order.paid` in Razorpay Dashboard, then cancel/refund in Test Mode.
   - Keep `ENABLE_LIVE_REFUNDS=false` and Razorpay in Test Mode until public commercial launch is separately approved.

---

## 3. Rollback Procedure
- **Application Rollback:** Promote previous deployment `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`40b10d5`) in Vercel Dashboard ONLY if schema-compatible; note original pre-24.5 database credentials are unavailable, so rolling back the code does **not** restore the old unlocated database.
- **Database Safety:** Never run `seed.js` or destructive resets against `chefnavi_production`.

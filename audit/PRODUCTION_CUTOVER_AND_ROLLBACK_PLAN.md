# CHEFNAVI — Production Cutover and Rollback Plan

**Rollback Deployment Target:** `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`origin/main` @ `40b10d5`)  
**New Target:** `fix-production-remediation` (`b942683`) + `chefnavi_production`  

---

## 1. Safe Cutover Sequence (Prevents Orders During Transition)
1. **Update Production `MONGO_URI` first** in Vercel Dashboard (point to `chefnavi_production`, where `restaurants` has `0` documents — so no customer can place an order until the admin approves the first real restaurant and its pickup pin is set!).
2. **Merge `fix-production-remediation` → `main`** and push to `origin/main` to trigger the Production build.
3. **Verify `/api/health/ready`** returns `200 { status: "ready", db: "connected" }`.
4. **Admin Onboarding:** Log into `/admin` (with MFA), create categories/coupons, approve the first real restaurant & delivery partner, and have the restaurant owner pin their exact pickup entrance in **Restaurant Profile** before opening (`isOpen: true`).

## 2. Rollback Procedure & Limitations
- **Limitation (Unavailable Original DB Credentials):** Because the original pre-24.5 Production MongoDB cluster credentials are unavailable locally, **Vercel Instant Rollback** to `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`40b10d5`) restores the prior application code and its baked-in original environment snapshot.
- **Database Rollback for `chefnavi_production`:** Before any future schema/data changes on `chefnavi_production`, take an Atlas Snapshot or `npm run backup`. To roll back code on `main`, run `git checkout main && git revert -m 1 <merge-sha> && git push origin main` (or use Vercel Instant Rollback).

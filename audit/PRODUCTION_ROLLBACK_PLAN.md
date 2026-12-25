# CHEFNAVI — Production Rollback Plan

**Current Production Rollback Target:** `origin/main` commit `40b10d5` & Vercel Production deployment `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`https://chefnavi.vercel.app/`).

---

## 1. Instant Vercel Application Rollback
1. Open **Vercel Dashboard → `chefnavi` → Deployments**.
2. Locate **`dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf`** (`40b10d5`, `READY`).
3. Click **⋯ → Instant Rollback** (or **Promote to Production**).
4. Verify `GET https://chefnavi.vercel.app/api/health` returns `200`.

## 2. Git Rollback (If `fix-production-remediation` Was Merged to `main`)
1. `git checkout main`
2. `git revert <merge-commit-sha>`
3. `git push origin main`

## 3. Database Rollback
1. Restore the pre-migration `.cnbackup` snapshot created in `PRODUCTION_MIGRATION_PLAN.md` Step 1 to a clean recovery database using `scripts/backup.js`.
2. Update `MONGO_URI` in Vercel **Production** Environment Variables to the recovery database and redeploy.

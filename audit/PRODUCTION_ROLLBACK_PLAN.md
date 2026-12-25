# CHEFNAVI — Production Rollback Plan

**Current Production Rollback Target:** `origin/main` commit `40b10d5` & active Vercel Production deployment (`https://chefnavi.vercel.app/`).

---

## 1. Application Rollback (Vercel)
1. Open **Vercel Dashboard → ChefNavi → Deployments**.
2. Locate the last known-good **Production** deployment (`40b10d5` on `main`).
3. Click **⋯ → Instant Rollback** (or **Promote to Production**).
4. Verify `GET https://chefnavi.vercel.app/api/health` returns `200`.

## 2. Git Rollback (If Merged to `main`)
1. `git checkout main`
2. `git revert <merge-commit-sha>` (or `git reset --hard 40b10d5` only if coordinated)
3. Push revert commit to `origin/main` to trigger clean rebuild.

## 3. Database Rollback
1. Never apply migrations without running `MONGO_URI="<prod-uri>" BACKUP_SECRET="<secret>" npm run backup` first.
2. Restore pre-migration encrypted `.cnbackup` snapshot to a clean recovery database using `scripts/backup.js`.
3. Update `MONGO_URI` in Vercel Environment Variables to the recovery database and redeploy.

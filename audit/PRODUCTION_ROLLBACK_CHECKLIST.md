# CHEFNAVI — Production Rollback Checklist (Phase 23)

**Rollback Target Deployment:** `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`READY`)  
**Rollback Target Git Commit:** `40b10d5` (`origin/main`)  

---

## Rollback Triggers
Initiate immediate rollback if any of the following occur after Production deployment:
- `GET https://chefnavi.vercel.app/api/health/ready` returns `503` or `500`
- Customer checkout, login, or `/api/dishes` returns unexpected `5xx` errors
- Razorpay webhook signature verification fails on legitimate events (`402`/`500`)

## Rollback Steps
1. **Vercel Instant Rollback:**
   - Vercel Dashboard → `chefnavi` → **Deployments** → `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` (`40b10d5`) → **⋯ → Instant Rollback**.
2. **Verify App Health:**
   - `GET https://chefnavi.vercel.app/api/health` → `200 OK`.
3. **Git Revert (if needed):**
   - `git checkout main && git revert -m 1 <merge-commit-sha> && git push origin main`.
4. **Database Rollback (if migration caused issues):**
   - Restore the pre-migration `.cnbackup` snapshot to a clean recovery DB via `scripts/backup.js`, update Production `MONGO_URI`, and redeploy.

# CHEFNAVI — Production Maintenance & Operations Guide

**Production URL:** https://chefnavi.vercel.app (`main` @ `2eda466`, `dpl_4SCJLoSs3S9nP5w3RPvw34hSFgCi`)  
**Production Database:** `chefnavi_production`  

---

## 1. Backup & Restoration
- **Automated / CLI Backup:** Run `npm run backup` against `chefnavi_production` (creates timestamped BSON/JSON backup) and verify restoration into an isolated recovery DB via `npm run restore:test` (`scripts/backup.js`).
- **MongoDB Atlas Snapshots:** Verify Atlas automated backup/snapshot retention in MongoDB Atlas Console.

## 2. Rollback & Error Monitoring
- **Vercel Rollback:** In Vercel Dashboard → `chefnavi` → Deployments, promote a prior schema-compatible `READY` deployment (`dpl_Dkwi7cUvJeU3GwKRDpHDDguWmj45` on `9958a8b`). Never roll back to pre-24.5 `40b10d5` expecting access to the unlocated legacy database.
- **Runtime Logs:** Inspect `npx vercel logs https://chefnavi.vercel.app --since 1h` for 500s, `[admin-mfa]`, `[CHEFNAVI DB]`, or `[security]` events.

## 3. Payment Reconciliation, Approvals & Complaints
- **Payments & Refunds:** Use Admin Panel → **Payments** tab (`Check refund` calls `/api/admin/orders/:id/refund` with idempotency key) to reconcile `Refund Pending` / `Refund Failed` orders against Razorpay Dashboard.
- **Partner Approvals:** Review FSSAI, address, PIN code, and driving licence in Admin Panel → **Pending Partners** before approving; use the Rejection Reason modal (`>= 5` chars) for incomplete applications.
- **Delivery Issues / Complaints:** Riders report issues via `POST /api/delivery/me/orders/:id/issues`; admins resolve and release stuck deliveries in Admin Panel → **Orders**.

# CHEFNAVI — Phase 24 Production Database Read-Only Verification

**Status:** **STOPPED — PRODUCTION DATABASE IDENTITY MISMATCH**  
**Date:** 2026-12-26  

---

## 1. Critical Finding: `chefnavi` Database Is Empty (`0` Collections)
- **Git Ignore Check:** `.env.production-readonly` is ignored by `.gitignore:54` (`.env*`).
- **Connection Verified (`task-787`):**
  - **Cluster:** `ac-2j96msz-shard-00-{00,01,02}.0dxrpnd.mongodb.net:27017`
  - **Authenticated User:** `chefnavi_prod_readonly` (`read@chefnavi`)
  - **Database Name:** `chefnavi`
- **Collections Found in `chefnavi`:** **`0` (empty database)** — `db.listCollections()` returned nothing, and `db.collection('restaurants').indexes()` threw `MongoServerError: ns does not exist: chefnavi.restaurants` (`code: 26`).

## 2. Cross-Check Against Live Production API (`https://chefnavi.vercel.app/`)
- Live `GET https://chefnavi.vercel.app/api/restaurants` (`task-724`) returns **3 restaurants**:
  1. `CN-IND-01` (`CHEFNAVI Central Kitchen — Indiranagar`)
  2. `CN-KOR-02` (`CHEFNAVI Cloud Kitchen — Koramangala`)
  3. `CN-8901` (`chefsarathi`)
- Because `chefnavi` on `0dxrpnd.mongodb.net` has **0 collections**, **`chefnavi` is NOT the database currently serving live Production**.
- **Most Likely Cause:** When a MongoDB Atlas SRV URI omits the database name (e.g., `mongodb+srv://...0dxrpnd.mongodb.net/?retryWrites=true`), MongoDB writes to the **`test`** database by default instead of `chefnavi`.

## 3. Dry-Run Migration & Backup Status
- **Dry-Run Migration:** Aborted at `restaurants.indexes()` (`NamespaceNotFound`) — **zero writes performed**, **zero indexes created**.
- **Backup/Restore (`scripts/backup.js`):** Verified `backup()` uses AES-256-GCM encryption (64 MB limit) and `restoreTest()` requires an empty `chefnavi_restore_*` DB; for live Production, Atlas managed snapshots are also available.

## 4. Required Owner Action Before Proceeding
1. Open **MongoDB Atlas → Browse Collections** on cluster `0dxrpnd.mongodb.net` and check which database (`test` or another DB name) contains `restaurants` (`CN-IND-01`, `CN-KOR-02`, `CN-8901`), `dishes`, `orders`, and `users`.
2. Grant `chefnavi_prod_readonly` temporary **`read`** access to that actual active database (e.g., `read@test`) and update `.env.production-readonly` to target it so we can complete the read-only inspection and dry-run migration.
3. Also verify whether your restored **Vercel Production `MONGO_URI`** includes `/<actual-db-name>` so a future Production redeploy connects to the live data rather than an empty `chefnavi` database!

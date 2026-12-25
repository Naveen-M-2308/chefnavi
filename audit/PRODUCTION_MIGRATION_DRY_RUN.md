# CHEFNAVI — Production Migration Dry-Run Report (Phase 23)

**Status:** **PENDING USER APPROVAL & PRODUCTION `MONGO_URI` EXECUTION**  
**Script:** `scripts/migrate-delivery.js` (dry-run by default: `write = false`)  
**Date:** 2026-12-25  

---

## 1. Read-Only Production Observations (`GET https://chefnavi.vercel.app/api/restaurants`)
Direct MongoDB connection to Production (`chefnavi`) was **not executed** because Production `MONGO_URI` is stored as a Vercel `sensitive` variable and is not present locally. However, the live public endpoint `/api/restaurants` returned **3** restaurants:

| Branch Code | Name | `pickupLocation` | `geo` | Eligible for Auto-Backfill? |
|---|---|---|---|---|
| `CN-IND-01` | `CHEFNAVI Central Kitchen — Indiranagar` | `{ lat: null, lng: null }` | `undefined` | **Yes (Demo)** → Coimbatore (`11.0085, 76.9510`) |
| `CN-KOR-02` | `CHEFNAVI Cloud Kitchen — Koramangala` | `{ lat: null, lng: null }` | `undefined` | **Yes (Demo)** → Coimbatore (`11.0183, 76.9685`) |
| `CN-8901` | `chefsarathi` | `{ lat: null, lng: null }` | `null` | **NO (Real Restaurant)** — never invent coordinates; owner must set real entrance in Restaurant Profile |

## 2. Exact Commands to Execute Upon Approval
```bash
# 1. Encrypted backup first (zero writes to prod)
MONGO_URI="<production-uri>" BACKUP_SECRET="<secret>" npm run backup

# 2. Verify backup integrity on isolated recovery DB
MONGO_URI="<isolated-recovery-uri>" BACKUP_SECRET="<secret>" npm run restore:test

# 3. Dry-run migration (zero writes)
MONGO_URI="<production-uri>" node scripts/migrate-delivery.js

# 4. Apply migration (after reviewing dry-run counts)
MONGO_URI="<production-uri>" node scripts/migrate-delivery.js --apply
```

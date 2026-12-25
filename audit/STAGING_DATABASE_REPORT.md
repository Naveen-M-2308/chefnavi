# CHEFNAVI — Staging Database Report (Phase 20)

**Status:** **PENDING STAGING `MONGO_URI` & USER APPROVAL** (Production DB untouched.)

---

## 1. Safety & Readiness Verified Locally
- `seed.js`: Inserts Coimbatore demo kitchens (`CN-IND-01`, `CN-KOR-02`) with valid `pickupLocation` and GeoJSON `geo: { type: 'Point', coordinates: [lng, lat] }`.
- `scripts/migrate-delivery.js`: Dry-run by default (`write = false`), idempotent, optimistic concurrency (`{ _id, updatedAt, status }`), demo-only coordinate backfill (`CN-IND-01`, `CN-KOR-02`), never invents coordinates for real restaurants.
- Geospatial `2dsphere` & unique indexes verified in `tests/delivery.test.js` and `tests/security.test.js` under `mongoose@9.13.6`.

## 2. Staging Execution Procedure (Upon User Approval)
- **If staging DB is empty:**
  `MONGO_URI="<staging-uri>" npm run seed`
- **If staging DB has existing data:**
  1. `MONGO_URI="<staging-uri>" BACKUP_SECRET="<secret>" npm run backup`
  2. `MONGO_URI="<staging-uri>" node scripts/migrate-delivery.js` *(review dry-run output)*
  3. `MONGO_URI="<staging-uri>" node scripts/migrate-delivery.js --apply`

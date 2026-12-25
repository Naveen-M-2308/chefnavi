# CHEFNAVI — Database Migration Plan (`REM-003`)

**Status:** **PENDING USER APPROVAL (Do NOT execute against production without explicit sign-off)**  

---

## 1. Purpose & Verified Safety Guarantees (`scripts/migrate-delivery.js`)
- **Dry-run by default:** `node scripts/migrate-delivery.js` sets `write = false` (zero DB writes) and logs summary counts.
- **Demo-only backfill:** Only `CN-IND-01` and `CN-KOR-02` are eligible for demo coordinate backfill (`Coimbatore`), and only when both `geo` and `pickupLocation.lat`/`lng` are `null`. Real restaurants are **never** assigned invented coordinates.
- **GeoJSON order:** Uses `[longitude, latitude]` (`[76.951, 11.0085]` and `[76.9685, 11.0183]`).
- **Optimistic concurrency:** Updates active orders only when `{ _id, updatedAt, status }` match unchanged state.
- **Automated verification:** `tests/delivery.test.js` (`migration copies an existing pin once and preserves confirmed locations`) and `tests/security.test.js` (`backups restore data and indexes only to a new recovery database`) pass on `MongoMemoryServer`.

## 2. Staging / Production Execution Steps (After Approval)
1. **Backup first:**
   `MONGO_URI="<target-uri>" BACKUP_SECRET="<secret>" npm run backup`
2. **Verify backup restore on an isolated recovery DB:**
   `MONGO_URI="<isolated-recovery-uri>" BACKUP_SECRET="<secret>" npm run restore:test`
3. **Run migration dry-run:**
   `MONGO_URI="<target-uri>" node scripts/migrate-delivery.js`
4. **Apply migration:**
   `MONGO_URI="<target-uri>" node scripts/migrate-delivery.js --apply`
5. **Verify `/api/restaurants`:** Confirm `pickupLocation.lat` and `pickupLocation.lng` are non-null numbers for demo kitchens.

## 3. Rollback Instructions
- If any unexpected state occurs during migration, restore the pre-migration encrypted snapshot created in Step 1 to a clean recovery database using `scripts/backup.js` and update `MONGO_URI` to point to the restored database.

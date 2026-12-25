# CHEFNAVI — Production MongoDB Read-Only Access & Dry-Run Guide

**Purpose:** Allow temporary, least-privilege **read-only** inspection and dry-run migration verification against the actual `chefnavi` Production database without exposing Production write credentials or modifying Production data.

---

## 1. Create a Temporary Read-Only Atlas User
1. Open **MongoDB Atlas → Database Access → Add New Database User**.
2. Choose **Password** authentication and create a temporary user (e.g., `chefnavi_audit_ro`).
3. Under **Built-in Role / Specific Privileges**, assign **`read`** role **ONLY** on database **`chefnavi`** (never `readWrite`, never `atlasAdmin`, never `chefnavi_staging`).
4. Under **Temporary User**, set an expiration (e.g., **6 Hours**).

## 2. Run Read-Only Inspection & Migration Dry-Run Locally
Pass the temporary read-only URI via an environment variable in your terminal (never save it into `.env` or commit it):

```powershell
# PowerShell (temporary session-only env var; never persisted to disk)
$env:PROD_RO_URI = "mongodb+srv://chefnavi_audit_ro:<TEMP_PASSWORD>@<CLUSTER>.mongodb.net/chefnavi?retryWrites=true&w=majority"

# 1. Verify database identity & collection counts (read-only)
node -e "require('dns').setServers(['8.8.8.8','1.1.1.1']); const {MongoClient}=require('mongoose').mongo; (async()=>{const c=new MongoClient(process.env.PROD_RO_URI); await c.connect(); const db=c.db(); console.log('DB:', db.databaseName); for(const col of await db.listCollections().toArray()){console.log(col.name, await db.collection(col.name).countDocuments());} await c.close();})()"

# 2. Run migration script in strict DRY-RUN mode (no --apply flag = zero writes)
$env:MONGO_URI = $env:PROD_RO_URI
node scripts/migrate-delivery.js

# 3. Clear temporary env vars immediately
Remove-Item Env:PROD_RO_URI, Env:MONGO_URI
```

## 3. Delete Temporary User After Audit
Delete `chefnavi_audit_ro` in **MongoDB Atlas → Database Access** once dry-run verification is complete.

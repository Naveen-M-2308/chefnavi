# CHEFNAVI — Production Database Discovery Report (Phase 24.3)

**Status:** **BLOCKER IDENTIFIED — ORIGINAL PRODUCTION DB IS ON A DIFFERENT ATLAS CLUSTER / PROJECT / ACCOUNT**  
**Date:** 2026-12-26  

---

## 1. Evidence Summary

### A. Live Production (`dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf`) Uses Persistent External MongoDB
- **Commit `40b10d5` (`config/db.js`):** In `NODE_ENV=production`, `connectDB()` throws on failure and **never** uses `mongodb-memory-server`.
- **Live `/api/restaurants` Timestamps (`task-724` & Phase 24.3 check):**
  - `CN-IND-01` (`CHEFNAVI Central Kitchen — Indiranagar`, `_id: 6b14dea48f969527e953a0fd`): `createdAt: 2026-12-06T04:03:48.451Z`, `updatedAt: 2026-12-24T09:25:41.477Z`
  - `CN-KOR-02` (`CHEFNAVI Cloud Kitchen — Koramangala`, `_id: 6b14dea48f969527e953a0fe`): `createdAt: 2026-12-06T04:03:48.451Z`, `updatedAt: 2026-12-24T09:25:41.477Z`
  - `CN-8901` (`chefsarathi`, `_id: 6b2ce01c92f4fbe9192bb21e`): `createdAt: 2026-12-24T09:04:28.885Z`, `updatedAt: 2026-12-25T14:01:05.711Z`
- These multi-day `createdAt`/`updatedAt` timestamps prove existing restaurant, customer, and order data is **persistently stored** in an active MongoDB Atlas database.

### B. Why `chefnavi` on `chefnavi.0dxrpnd.mongodb.net` Was Empty
- Both `.env` (`chefnavi_staging`) and `.env.production-readonly` (`chefnavi`) point to hostname **`chefnavi.0dxrpnd.mongodb.net`** (Project 0).
- Atlas Data Explorer on `chefnavi.0dxrpnd.mongodb.net` shows only `chefnavi_staging` and `sample_mflix` (neither `chefnavi` nor `test` exists there).
- Therefore, the original `MONGO_URI` baked into `dpl_9LsMzMdZ4Z8PxZZYXkEtSK4s3SVf` points to a **different MongoDB Atlas cluster, project, or Atlas account** created on or before `2026-12-06`.

### C. Vercel Deployment Logs & Sensitive Env Var Scope
- Vercel Deployment Events API returned `403` (`forbidden`) with the CLI token, and Vercel `sensitive` env vars cannot be decrypted via API.
- **CRITICAL WARNING:** Do **NOT** redeploy Production until you verify that the restored Production `MONGO_URI` in Vercel points to the **original cluster** holding `CN-8901` (`chefsarathi`), NOT the empty `chefnavi.0dxrpnd.mongodb.net/chefnavi`!

---

## 2. Owner Instructions to Locate the Original Production Cluster
1. Log into **MongoDB Atlas** and check:
   - **Organization / Project Switcher** (top-left dropdown) for other Projects besides `Project 0`.
   - **Other Email / Google Sign-In Accounts** you may have used on `2026-12-06` when the cluster was first created (e.g., personal vs college/work Gmail).
2. Check your **browser password manager**, **notes**, or **Vercel activity/audit log** for the original `mongodb+srv://...` cluster hostname (it will be a different `.mongodb.net` hostname from `chefnavi.0dxrpnd.mongodb.net`).
3. Once found:
   - Create a temporary `read`-only user on that original database and put its URI in `.env.production-readonly`.
   - Confirm Vercel Production `MONGO_URI` points to that exact original cluster/database.
   - Reply so we can complete the read-only verification and dry-run migration against the real Production data.

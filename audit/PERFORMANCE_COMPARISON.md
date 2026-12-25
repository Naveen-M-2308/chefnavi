# CHEFNAVI — Performance Comparison Report

**Date:** 2026-12-25  

---

## 1. Frontend Bundle Comparison (`npm run build`)

| Metric | Before Remediation | After Remediation | Change |
|---|---:|---:|---|
| Main JS Bundle (`index-*.js`) | 452.29 kB (139.44 kB gzip) | **392.54 kB (126.39 kB gzip)** | **-59.75 kB raw (-13.2%)** |
| AdminPanel Chunk | Bundled in main | **35.39 kB (7.92 kB gzip)** | Lazy-loaded only on `/admin` |
| DeliveryDashboard Chunk | Bundled in main | **17.99 kB (6.66 kB gzip)** | Lazy-loaded only for riders |
| RestaurantDashboard Chunk | Bundled in main | **11.14 kB (3.16 kB gzip)** | Lazy-loaded only for kitchens |
| PartnerPortalModal Chunk | Bundled in main | **8.80 kB (2.65 kB gzip)** | Lazy-loaded on demand |
| EntranceMap Chunk | Bundled in main | **25.36 kB (9.13 kB gzip)** | Lazy-loaded when pinning |
| Socket.IO (`realtime-*.js`) | Eagerly imported | **Dynamically imported** | Skipped on Vercel serverless |
| Build Time | 14.63s | **10.39s** | Faster build |

---

## 2. Image & Gallery Optimization (`PERF-002`)
- **PopularGallery (`src/components/PopularGallery.jsx`):** Added `loading="lazy"`, `decoding="async"`, explicit `width={260} height={155}` to prevent CLS, and `thumbUrl()` to request `w=480&q=75` instead of `w=900` from `images.unsplash.com`.

---

## 3. Backend & Cold-Start Optimization (`PERF-001`, `PERF-003`)
- **Cold Start (`server.js`, `api/index.js`):** Removed automatic `Model.init()` (6 models) and `seedDatabase()` (6 sequential DB queries) from `NODE_ENV === 'production'` cold starts, and decoupled `/api/health` liveness from `ensureReady()`. Production cold-start latency can only be measured after approved deployment to Vercel.
- **Admin Aggregations & Pagination (`routes/adminRoutes.js`):**
  - `GET /api/admin/dashboard`: Replaced full `Order.find()` scan with MongoDB `$group` aggregation + `.limit(6)` for `recentOrders`.
  - `GET /api/admin/orders`: Added `page` / `limit` pagination (default 100, max 200) and `.lean()`.
  - `GET /api/admin/customers`: Replaced full `Order.find()` scan with `$group` aggregation by `user` + paginated `User.find()`.
  - `GET /api/admin/orders/export/excel`: Added `.limit(5000).lean()` and streaming-friendly CSV generation.

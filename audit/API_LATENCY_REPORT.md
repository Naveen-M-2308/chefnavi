# CHEFNAVI — Phase 35 API Latency Report

**Date:** 2026-12-26  
**Preview Deployment:** `dpl_FWtQ3bgJvxKDSQ7P4f6ZBd2XKbWe` (`task-1720`)  

---

## 1. Measured Latency & Cache Headers

| Endpoint | Cold / First Hit | Warm Hit | Cache-Control |
|---|---|---|---|
| `GET /api/health` | `1741 ms` (`200`) | — | Private/uncached liveness |
| `GET /api/health/ready` | `2338 ms` (`200 {"status":"ready","db":"connected"}`) | — | Private/uncached readiness |
| `GET /api/restaurants` (Public Catalog) | `1780 ms` (`200`) | `324 ms` (`200`) | `public, max-age=60` (CDN/stale-while-revalidate) |
| Auth / Orders / Payments / Live GPS | — | — | Never cached in shared caches |

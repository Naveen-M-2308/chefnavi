# CHEFNAVI — Free Map Provider Limits & Commercial Launch Assessment

**Date:** 2026-12-26

---

## 1. Public Endpoint Usage Policies & Implemented Protections

| Service | Public Endpoint Used (Dev/Low-Volume) | Policy / Rate Limit | Protections Implemented in ChefNavi |
|---|---|---|---|
| **Vector Map Tiles** | `https://tiles.openfreemap.org/styles/liberty` | Community-hosted OpenFreeMap; no bulk downloading | Automatic fallback to OSM raster tiles; no offline prefetching |
| **Raster Map Tiles** | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | OSM Tile Usage Policy (limited/dev use; no bulk scraping) | Standard browser caching; OSM attribution preserved |
| **Nominatim** | `https://nominatim.openstreetmap.org` | Max **1 req/sec**, explicit `User-Agent`, no keystroke autocomplete | Explicit search submission only, `ChefNavi/1.0` `User-Agent`, serialized `1,100 ms` queue, `15 min` LRU cache, `8 s` timeout, Express rate limit (`40/min`) |
| **Overpass API** | `https://overpass-api.de/api/interpreter` | Shared public capacity; 429/504 under load | Zoom `>= 14` gate, bbox clamped to `<= 0.035°`, `4 s` throttle, `5 min` grid cache, `9 s` timeout, graceful degradation (`degraded: true`) |
| **OSRM Demo Server** | `https://router.project-osrm.org` | Demo/development only; no SLA, no live traffic | `30 s` route cache, `15 s` timeout, honest warning (`Estimated times exclude live traffic.`), Express rate limit (`40/min`) |

---

## 2. Commercial Launch Blockers (Before Public Scale)

Public OSM/Nominatim/Overpass/OSRM endpoints are **suitable for development, staging, and limited-usage testing**, **NOT** for high-traffic commercial production:

1. **Self-Hosted or Commercial Routing Required:** Replace `OSRM_URL=https://router.project-osrm.org` with self-hosted OSRM/Valhalla or a commercial provider before public launch.
2. **Self-Hosted or Commercial Geocoding Required:** Replace `NOMINATIM_URL` / set `PHOTON_URL` to a self-hosted Nominatim/Photon instance or commercial geocoder to avoid 1 req/sec throttling under concurrent checkout traffic.
3. **Dedicated Tile Hosting Required:** Configure `VITE_MAPLIBRE_STYLE_URL` / `VITE_TILE_URL` to a dedicated tile server or commercial tile CDN before high-volume customer traffic.
4. **Live Traffic ETA:** OSRM free-flow durations do not include live traffic delays.
5. **Real-Time Transport on Vercel:** Vercel serverless functions do not maintain persistent Socket.IO connections; polling fallback handles live order tracking cleanly in serverless environments.

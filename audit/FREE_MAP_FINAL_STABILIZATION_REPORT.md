# CHEFNAVI — Free Map Final Stabilization Report

**Date:** 2026-12-26  
**Branch:** `feature/pin-delivery-location`  
**Stabilized Commit:** `e858e30`  
**Preview URL:** https://chefnavi-hy81fu3qs-naveen-ms-projects-7ce9cbd6.vercel.app  
**Production Status:** Unchanged (`main` not merged, no Production deploy, live payments disabled)

---

## 1. Stabilization Improvements

1. **Native Vector Tile POI Visibility (`OpenFreeMap Liberty`):**
   - Inspected `https://tiles.openfreemap.org/styles/liberty` (`111` layers; native POI layers: `poi_r1`, `poi_r7`, `poi_r20`, `poi_transit`).
   - Added `ensureUrbanPoiLayers(map)` in `src/navigation/openRouting.js` and invoked it on `load` and `styledata` in both `EntranceMap.jsx` and `OpenRouteMap.jsx` (`visibility: 'visible'`, tuned `minzoom`: `poi_r1: 13.5`, `poi_r7: 14.5`, `poi_r20: 15.5`).
   - Prioritized native vector tile POI click inspection (`map.queryRenderedFeatures`) in `EntranceMap.jsx`, keeping Overpass (`zoom >= 15`) as a graceful optional supplement.

2. **Tamil Nadu Administrative Boundaries & Village Disambiguation (`services/geocoding.js`):**
   - Added `isTamilNaduAdmin(address)` checking `ISO3166-2-lvl4 === 'IN-TN'` and `state` alongside `TAMIL_NADU_BOUNDS` (`8.0–13.65, 76.2–80.4`), rejecting out-of-state locations inside the bounding rectangle (`Admin TN check: true`, `Kerala rejected: false`).
   - Added token-based candidate scoring (`scorePlaceMatch`) across `limit=8` Nominatim results to distinguish identically named villages:
     - `Kethanur, Palladam, Tiruppur` → `Palladam, Tiruppur, 641671`, `[77.265608, 10.9155009]`, `Kethanur, Palladam, Tiruppur, Tamil Nadu, 641671, India`.
     - `Kethanur, Tiruppur, Tamil Nadu` → `Palladam, Tiruppur, 641671`, `[77.265608, 10.9155009]`.

3. **Map Bundle Optimization & Lazy Loading:**
   - Replaced full `@turf/turf` (`145` packages) with `@turf/circle` + `@turf/helpers`.
   - Switched `OpenRouteMap.jsx` from static top-level imports to dynamic `import('maplibre-gl')` / `import('leaflet')` inside `useEffect`, reducing `RouteMap-*.js` from `34.16 kB` (`10.45 kB` gzip) to `13.37 kB` (`5.15 kB` gzip) and Vite module count from `519` to `201`.

4. **Cross-Instance Nominatim Rate Limiting & Shared Cache (`services/geocoding.js`):**
   - Added MongoDB-backed atomic slot reservation (`provider_throttles`, `1,150 ms` interval) and 24-hour TTL `geocode_cache` collection when MongoDB is connected, falling back to process-local queue/cache when disconnected.
   - Added 1 controlled retry (`1.2 s` delay) on transient `5xx`/network errors while never retrying `429`.

---

## 2. Verification Results

| Check | Result |
|---|---|
| `npm run lint` | Passed (`0` errors, `0` warnings) |
| `npm run build` | Passed in `12.20s` (`201` modules; `RouteMap-*.js` `13.37 kB`, `EntranceMap-*.js` `34.46 kB`) |
| `npm audit --omit=dev` | `found 0 vulnerabilities` |
| `npm test` | **29 / 29 passed** (`0` failed, `0` skipped, `duration_ms 167033.0083`) |
| **Lighthouse (Mobile)** | Performance `86`, Accessibility `100`, Best Practices `100`, SEO `100`, LCP `3.6 s`, TBT `200 ms`, CLS `0.002` |
| **Lighthouse (Desktop)** | Performance `97`, Accessibility `100`, Best Practices `100`, SEO `100`, LCP `1.0 s`, TBT `110 ms`, CLS `0.001` |

---

## 3. Remaining Limitations & Manual Checks

- **Public Endpoints Not for High-Scale Commercial Production:** Public Nominatim, Overpass, OSRM, and OpenFreeMap endpoints remain suitable only for dev/staging/low-volume testing; self-hosted or commercial providers are required before public launch.
- **Physical Smartphone GPS Field Test:** Not yet performed on real mobile hardware.
- **Interactive Preview Sign-Off:** Complete manual browser verification on Vercel Preview before approving merge into `main`.

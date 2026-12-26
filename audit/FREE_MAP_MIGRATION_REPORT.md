# CHEFNAVI — Zero-Budget Free Map Migration Report

**Date:** 2026-12-26  
**Branch:** `feature/pin-delivery-location`  
**Implementation Commit:** `c269dd8`  
**Preview Deployment:** `dpl_HptW1vDYHgd3gms3uvgz5H2ZTAaC`  
**Preview URL:** https://chefnavi-g3fhq1xj0-naveen-ms-projects-7ce9cbd6.vercel.app  
**Production Status:** Unchanged (`main` not merged, Production DB/env untouched, live payments disabled)

---

## 1. Migration Summary

ChefNavi has been migrated from paid Google Maps APIs to a **100% open-source, zero-budget mapping and navigation stack** without deleting existing Google Maps environment variables and while keeping a configurable `VITE_MAP_PROVIDER` switch (`'open'` default, `'google'` optional).

| Capability | Previous (Paid) | New (Zero-Budget Open-Source) |
|---|---|---|
| Interactive Map Renderer | Google Maps JS API | **MapLibre GL JS** (`vectorStyleUrl` Liberty style with OSM raster fallback; Leaflet fallback if WebGL unavailable) |
| Address Search & Reverse Geocoding | Google Geocoding / Places | **Nominatim** (`nominatim.openstreetmap.org`) with `User-Agent`, 1.1s throttle queue, 15-min TTL cache, Tamil Nadu bounds |
| Nearby Landmark / POI Discovery | Google Places | **Overpass API** (`overpass-api.de`) at zoom `>= 14` with bbox clamping, 4s throttle, 5-min cache, graceful degradation |
| Route & Turn-by-Turn Navigation | Google Routes / Directions | **OSRM** (`router.project-osrm.org`) translated to ChefNavi `trip` / `maneuvers` format (plus optional `VALHALLA_URL`) |
| Geospatial Calculations | Custom math | **Turf.js** (`@turf/turf` `circle` & `point` for GPS accuracy radius) + polyline projection |
| Voice Guidance | Browser SpeechSynthesis | **Browser `SpeechSynthesis` API** (`en-IN` in `RideGuidance.jsx`) |

---

## 2. Files Updated

- `package.json` / `package-lock.json`: Added `maplibre-gl` and `@turf/turf`.
- `services/geocoding.js`: Added Nominatim search & reverse geocoding (with Tamil Nadu bounds, throttling, and caching), plus `fetchNearbyPois` via Overpass API.
- `routes/mapRoutes.js`: Added `POST /api/maps/pois` and upgraded `POST /api/maps/route` to support OSRM-compatible routing alongside optional `VALHALLA_URL`.
- `src/api.js`: Added `api.nearbyPois(bbox)`.
- `src/navigation/openRouting.js`: Set default `mapProvider = import.meta.env.VITE_MAP_PROVIDER || 'open'` (`openMaps = mapProvider !== 'google'`), Turf.js `accuracyCircleGeoJson`, `TAMIL_NADU_BOUNDS`, and `buildUrbanRasterStyle()`.
- `src/components/EntranceMap.jsx`: Added `maplibreMap` with Urban/OSM style toggle, Overpass POI markers (`hospital`, `pharmacy`, `hotel`, `restaurant`, `shop`, `bank`, `fuel`, `education`, `transit`, `worship`, `civic`, `park`), GPS accuracy ring, fixed center red pin, stale-response guard, and Tamil Nadu validation.
- `src/components/OpenRouteMap.jsx`: Upgraded to `MapLibreRouteMap` (blue GPS indicator, red destination pin, blue route polyline, heading-up navigation, fullscreen/zoom controls) with `LeafletRouteMap` fallback when WebGL is unavailable.
- `src/components/Footer.jsx`: Updated embedded OpenStreetMap iframe coordinates to Coimbatore, Tamil Nadu (`11.0168, 76.9558`).
- `tests/pin.test.js`: Updated open-map container selector to `.entrance-dialog .maplibregl-map, .entrance-dialog .leaflet-container`.

---

## 3. Automated Verification Results

| Check | Result |
|---|---|
| `npm run lint` | Passed (0 errors, 0 warnings) |
| `npm run build` | Passed in `11.66s` (`519` modules) |
| `npm audit --omit=dev` | `found 0 vulnerabilities` |
| `npm test` | **29 / 29 passed** (`0` failed, `0` skipped, `duration_ms 139358.1055`) |
| Preview `/api/health/ready` | `{"status":"ready","db":"connected"}` |

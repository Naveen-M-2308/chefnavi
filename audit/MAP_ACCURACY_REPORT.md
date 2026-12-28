# CHEFNAVI — Zero-Budget Map & Address Accuracy Report

**Date:** 2026-12-26  
**Provider:** OpenStreetMap Nominatim + Overpass API + Turf.js  
**Service Area:** Tamil Nadu, India (`lat: 8.00–13.65`, `lng: 76.20–80.40`)

---

## 1. Live Tamil Nadu Geocoding & Routing Verification

Executed directly against `services/geocoding.js` and `router.project-osrm.org`:

| Query / Operation | Latency | Coordinates `[lng, lat]` | Postal Code | Returned Address / Result |
|---|---|---|---|---|
| `Coimbatore, Tamil Nadu` | `602 ms` | `[76.9628425, 11.0018115]` | `641001` | `Coimbatore, Coimbatore North, Coimbatore, Tamil Nadu, 641001, India` |
| `Tiruppur, Tamil Nadu` | `923 ms` | `[77.5325466, 10.7915267]` | — | `Tiruppur, Tamil Nadu, India` |
| `Palladam, Tamil Nadu` | `1,324 ms` | `[77.2817262, 10.9708115]` | — | `Palladam, Tiruppur, Tamil Nadu, India` |
| `Kethanur, Tamil Nadu` | `1,420 ms` | `[79.3709513, 10.8244108]` | `612801` | `Kethanur, Valangaiman, Thiruvarur, Tamil Nadu, 612801, India` *(Note: ambiguous village name; include district e.g. `Kethanur, Tiruppur` for Tiruppur Kethanur)* |
| Reverse Geocode `(11.0168, 76.9558)` | `716 ms` | `[76.9558, 11.0168]` | — | `North Coimbatore Flyover, Gandhipuram, Ward 51, Central Zone, Coimbatore, Coimbatore North` |
| Overpass POIs (`11.010–11.022, 76.950–76.962`) | `664 ms` | — | — | `count=0, degraded=true` (public `overpass-api.de` returned transient non-OK; handled gracefully without map failure) |
| OSRM Route (`Coimbatore -> Tiruppur`) | `1,388 ms` | — | — | HTTP `200 Ok`, distance `55,300 m` (`55.3 km`), duration `3,147 s` (`~52 min`), `22` turn-by-turn steps |

---

## 2. Coordinate & Pin Preservation

- **Pin-First Guarantee (`EntranceMap.jsx`):** Reverse geocoding never moves the user's pinned coordinates and uses `version.current` sequence IDs to discard stale async responses.
- **Boundary Enforcement:** Both frontend (`EntranceMap.jsx`) and backend (`services/geocoding.js`) validate coordinates against Tamil Nadu bounds (`8.0–13.65, 76.2–80.4`).
- **GeoJSON Storage:** Coordinates are stored as `[longitude, latitude]` in MongoDB (`GeoPoint.js`), preserving 30 km rider dispatch accuracy.
- **Physical Smartphone GPS:** **NOT VERIFIED** (requires real mobile device field testing).

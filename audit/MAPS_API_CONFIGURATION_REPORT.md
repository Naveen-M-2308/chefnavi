# CHEFNAVI — Phase 32 Maps API Configuration Report

**Date:** 2026-12-26  

---

## 1. Configuration & Fallback Verification

| Item | Observed State | Status |
|---|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` Vercel Scopes | Present in `production` (encrypted) and `preview` (encrypted), `0` shared | **PASS** |
| Google Maps Loader (`src/utils/googleMapsLoader.js`) | Loads `maps.googleapis.com/maps/api/js?v=weekly&region=IN&loading=async`, handles `gm_authFailure` & 20s timeout | **PASS** |
| OpenStreetMap / Valhalla Fallback (`EntranceMap.jsx`, `OpenRouteMap.jsx`, `useDirections.js`) | Automatically engages if Google Maps key is missing or `gm_authFailure` fires; never fabricates routes or GPS | **PASS** |
| Google Cloud Console HTTP Referrer & API Restrictions | Cannot be read via Vercel API; owner should verify `https://chefnavi.vercel.app/*` HTTP referrer restriction and enabled Maps JS / Places / Geocoding / Routes APIs in Google Cloud Console | **NOT TESTED (Owner Console Check)** |

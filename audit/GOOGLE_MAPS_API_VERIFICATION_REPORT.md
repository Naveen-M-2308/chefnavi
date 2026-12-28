# CHEFNAVI — Google Maps API Key Complete Verification Report

**Date:** 2026-12-26  
**Production URL:** https://chefnavi.vercel.app  
**Verification Mode:** Read-only (no source code, credentials, environment variables, billing settings, or production data modified; nothing deployed)

---

## 1. Executive Summary

- **Google Maps is NOT working on Production (`https://chefnavi.vercel.app/`).**
- **Primary Blocker (`RefererNotAllowedMapError`):** When `Maps JavaScript API` loads from `https://chefnavi.vercel.app/`, Google rejects the origin with:
  `Google Maps JavaScript API error: RefererNotAllowedMapError — Your site URL to be authorized: https://chefnavi.vercel.app/`
- **Secondary Blockers (`PERMISSION_DENIED` / HTTP 403):**
  - **Routes API (`routes.googleapis.com` / `google.maps.routes.Route.computeRoutes`):** Returns `PERMISSION_DENIED` (HTTP `403`).
  - **Places API (New) (`places.googleapis.com`):** Returns `PERMISSION_DENIED` (HTTP `403`) in direct HTTP checks.
- **Production Landing Page Map:** The landing page footer currently embeds OpenStreetMap (`https://www.openstreetmap.org/export/embed.html?...`), not Google Maps.

---

## 2. Environment Variable Inspection (Redacted)

| Location | Variable Name | Present | Scope / Notes |
|---|---|---|---|
| Local `.env` | `VITE_GOOGLE_MAPS_API_KEY` | Yes (`len=39`, `AIza...`) | Frontend Vite key; `VITE_MAP_PROVIDER` unset (defaults to `open` on `localhost`) |
| Local `verceldepoly.env` | `VITE_GOOGLE_MAPS_API_KEY` | Yes (`len=39`, `AIza...`) | Matches local `.env` length/prefix |
| Vercel Preview | `VITE_GOOGLE_MAPS_API_KEY` | Yes (Config, Preview) | No separate server-side `GOOGLE_MAPS_API_KEY` configured |
| Vercel Production | `VITE_GOOGLE_MAPS_API_KEY` | Yes (Config, Production) | No separate server-side `GOOGLE_MAPS_API_KEY` configured |

---

## 3. Service-by-Service Verification Results

### A. Browser Origin Verification (`https://chefnavi.vercel.app/`)

| API / Service | Status | Pass/Fail | HTTP Status | Google API Status | Latency | Exact Error Message (Redacted) | Root Cause | Recommended Solution |
|---|---|---|---|---|---|---|---|---|
| **Maps JavaScript API** | **FAILED** | FAIL | `200` (script) | `RefererNotAllowedMapError` | `630 ms` (load), `241 ms` (DOM `.gm-style`) | `Google Maps JavaScript API error: RefererNotAllowedMapError. Your site URL to be authorized: https://chefnavi.vercel.app/` | `https://chefnavi.vercel.app/*` is missing from the API key's HTTP Referrer restrictions in Google Cloud Console; triggers `gm_authFailure` in `googleMapsLoader.js`. | Add `https://chefnavi.vercel.app/*` (and `https://*.vercel.app/*` for Preview) to Website Restrictions in Google Cloud Console. |
| **Geocoding API** | **TIMEOUT** | FAIL | N/A | `TIMEOUT_15000MS` | `10,076 ms` | `TIMEOUT_15000MS` (preceded by `RefererNotAllowedMapError`) | Referrer authorization failure on `https://chefnavi.vercel.app/` prevents `Geocoder` from completing requests. | Authorize `https://chefnavi.vercel.app/*` and ensure **Geocoding API** is enabled under API Restrictions. |
| **Reverse Geocoding** | **FAILED** | FAIL | N/A | `undefined` response | `1 ms` | `Cannot read properties of undefined (reading 'results')` | `geocoder.geocode({ location })` resolved `undefined` after `RefererNotAllowedMapError`. | Authorize `https://chefnavi.vercel.app/*` and enable **Geocoding API**. |
| **Places API (New)** | **FAILED** | FAIL | N/A | TypeError / blocked | `665 ms` | `Cannot read properties of undefined (reading 'lat')` (after `RefererNotAllowedMapError`) | Referrer unauthorized on `https://chefnavi.vercel.app/`, plus Places API (New) is not permitted on the key (confirmed `403 PERMISSION_DENIED` below). | Authorize `https://chefnavi.vercel.app/*` and enable **Places API (New)** under API Restrictions. |
| **Places Autocomplete (Legacy `AutocompleteService`)** | **TIMEOUT** | FAIL | N/A | `TIMEOUT_15000MS` | `10,004 ms` | `TIMEOUT_15000MS` (+ deprecation warning for `AutocompleteService`) | Referrer unauthorized on `https://chefnavi.vercel.app/` prevents callback resolution. | Migrate to `AutocompleteSuggestion` (Places API New) and authorize `https://chefnavi.vercel.app/*`. |
| **Nearby Search (`Place.searchNearby`)** | **FAILED** | FAIL | N/A | Client/Auth failure | `5 ms` | `in property locationRestriction: Invalid LocationRestriction: {"center":{"lat":11.0168,"lng":76.9558},"radius":2000}` | JS `Place.searchNearby` requires `locationRestriction` using `google.maps.Circle` / `LatLngBounds` syntax, and Places API (New) is not enabled on the key. | Enable **Places API (New)** and use `new google.maps.Circle({ center, radius })` if `searchNearby` is called. |
| **Routes API (`google.maps.routes.Route`)** | **FAILED** | FAIL | `403` | `PERMISSION_DENIED` | `1,227 ms` | `ROUTES_COMPUTE_ROUTES: PERMISSION_DENIED: Permission denied on the service.` | **Routes API** is not enabled in the Google Cloud project or is excluded from the API key's API Restrictions. | Enable **Routes API** in Google Cloud Console and add it to the key's API Restrictions. |
| **DirectionsService (Legacy)** | **FAILED** | FAIL | N/A | `undefined` response | `1 ms` | `Cannot read properties of undefined (reading 'routes')` | `RefererNotAllowedMapError` on `https://chefnavi.vercel.app/` + deprecation notice (`google.maps.routes.Route.computeRoutes` recommended). | Authorize `https://chefnavi.vercel.app/*` and use **Routes API**. |

### B. Direct Non-Browser HTTP Verification (Local Key, No Referer Spoofing)

| API / Service | Status | Pass/Fail | HTTP Status | Google API Status | Latency | Exact Error Message (Redacted) | Root Cause |
|---|---|---|---|---|---|---|---|
| Maps JS API (`GET /maps/api/js`) | WORKING | PASS | `200` | Script returned | `709 ms` | None | Script endpoint itself returns JS; referrer check occurs in browser at runtime. |
| Geocoding API (`Coimbatore, Tamil Nadu, India`) | FAILED | FAIL | `200` | `REQUEST_DENIED` | `107 ms` | `API keys with referer restrictions cannot be used with this API.` | Key has HTTP Referrer restrictions (cannot be called from server-side without an unrestricted/IP-restricted server key). |
| Reverse Geocoding (`11.0168, 76.9558`) | FAILED | FAIL | `200` | `REQUEST_DENIED` | `437 ms` | `API keys with referer restrictions cannot be used with this API.` | Same as above (HTTP Referrer-restricted key). |
| Places API (New) Text Search | FAILED | FAIL | `403` | `PERMISSION_DENIED` | `558 ms` | `Permission denied on the service.` | **Places API (New)** is disabled or excluded from the API key's API Restrictions. |
| Places API (New) Autocomplete | FAILED | FAIL | `403` | `PERMISSION_DENIED` | `117 ms` | `Permission denied on the service.` | **Places API (New)** is disabled or excluded from the API key's API Restrictions. |
| Routes API (`computeRoutes`) | FAILED | FAIL | `403` | `PERMISSION_DENIED` | `333 ms` | `Permission denied on the service.` | **Routes API** is disabled or excluded from the API key's API Restrictions. |

---

## 4. Tamil Nadu Location Testing

Tested queries:
- `Coimbatore`
- `Tiruppur`
- `Palladam`
- `Kethanur`
- `Coimbatore Medical College Hospital`
- `Coimbatore Junction Railway Station`

**Result:** **FAILED / BLOCKED** — None of the 6 Tamil Nadu queries returned real Google address, coordinate, postal code, nearby POI, or route results from `https://chefnavi.vercel.app/` because:
1. `RefererNotAllowedMapError` blocked `Maps JavaScript API` and `Geocoder` on `https://chefnavi.vercel.app/`.
2. `PERMISSION_DENIED` (`403`) blocked `Places API (New)` and `Routes API`.

---

## 5. Browser & Portal Inspection (`https://chefnavi.vercel.app`)

- **Duplicate Google Maps `<script>` loading:** Not observed (`scriptCount: 0` on landing/partners before manual trigger; `googleMapsLoader.js` caches `loading` promise).
- **Production Landing Page Map:** Renders an OpenStreetMap `<iframe>` (`https://www.openstreetmap.org/export/embed.html?...`) in the footer rather than Google Maps.
- **Customer / Checkout / Restaurant / Rider Maps:** Could not render Google Maps cleanly on Production due to `RefererNotAllowedMapError` (`Your site URL to be authorized: https://chefnavi.vercel.app/`).
- **Physical Smartphone GPS Accuracy:** **NOT VERIFIED** (no physical mobile device verification performed).

---

## 6. Google Cloud Console Configuration

Direct Google Cloud Console access is unavailable from this environment:

| Check | Status | Manual Action Required in Google Cloud Console |
|---|---|---|
| Enabled APIs | **NOT VERIFIED** (inferred missing Places New & Routes API from `403 PERMISSION_DENIED`) | Enable **Maps JavaScript API**, **Geocoding API**, **Places API (New)**, and **Routes API** in *APIs & Services → Library*. |
| Billing Account Status | **NOT VERIFIED** | Confirm an active billing account is linked to the Google Cloud project in *Billing*. |
| API Key Application Restrictions | **Partially Confirmed** (`HTTP referrers` active; blocks `https://chefnavi.vercel.app/`) | Under *APIs & Services → Credentials → API Key → Website restrictions*, add: `https://chefnavi.vercel.app/*`, `https://*.vercel.app/*`, and `http://localhost:5173/*`. |
| API Key API Restrictions | **NOT VERIFIED** (`403 PERMISSION_DENIED` indicates missing APIs) | Under *API restrictions*, either allow **Maps JavaScript API**, **Geocoding API**, **Places API (New)**, and **Routes API** (or temporarily "Don't restrict key" while testing). |
| API Usage & Quotas | **NOT VERIFIED** | Check *APIs & Services → Quotas & System Limits* after enabling APIs. |

---

## 7. Next Steps Before Implementing / Deploying Any Map Theme

1. In **Google Cloud Console**, update the existing `VITE_GOOGLE_MAPS_API_KEY` restrictions to authorize `https://chefnavi.vercel.app/*` and `https://*.vercel.app/*`.
2. Enable **Maps JavaScript API**, **Geocoding API**, **Places API (New)**, and **Routes API** (and include all 4 in the key's API restrictions).
3. Re-run this verification against `https://chefnavi.vercel.app/` and confirm `RefererNotAllowedMapError` and `403 PERMISSION_DENIED` are resolved before deploying the new map theme.

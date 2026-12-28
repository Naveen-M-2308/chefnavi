# CHEFNAVI — Google Maps Accuracy & Premium Map Theme Upgrade Report

**Date:** 2026-12-26  
**Branch:** `feature/pin-delivery-location`  
**Implementation Commit:** `e2f7377` (`Upgrade Google Maps accuracy, Places autocomplete, and Roadmap/Hybrid theme`)  
**Preview Deployment ID:** `dpl_9nzndzaqGEEL6nmSfcY43Pvbtbs5`  
**Preview URL:** `https://chefnavi-337z2k6n9-naveen-ms-projects-7ce9cbd6.vercel.app`  
**Production Status:** Unchanged (no merge to `main`, no Production deploy, no Production DB or env modifications)

---

## 1. Summary of Implemented Changes

1. **`src/components/EntranceMap.jsx`**
   - Added native Google Maps `Roadmap` / `Hybrid` map type support (`mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'] }`, `satellite(enabled)` switching `map.setMapTypeId(enabled ? 'hybrid' : 'roadmap')`, and universal UI toggle).
   - Added `extractGoogleComponents(...)` to extract structured address components from Google Geocoding / Places results: `formattedAddress`, `premise`, `subpremise`, `buildingName`, `houseNumber`, `street`, `village`, `city`, `district`, `state`, `postalCode`, `country`, `placeId`, `plusCode`, and `locationType`.
   - Upgraded `lookup(input, useOpen, sessionToken)` to use Google Places API (New) `AutocompleteSuggestion.fetchAutocompleteSuggestions` (with `includedRegionCodes: ['in']`, Tamil Nadu `locationBias: { west: 76.2, south: 8.0, east: 80.4, north: 13.65 }`, and `AutocompleteSessionToken`), with fallback to `Geocoder`.
   - Added `280ms` debounced reverse-geocoding on `map_drag`, low-GPS accuracy warning (`accuracy > 100 m`), and non-`ROOFTOP` precision notice.
   - Preserved OpenMaps/Leaflet fallback (`useOpen`) for local/automated test environments without a live Google Maps key.

2. **`src/components/LocationPicker.jsx`**
   - Added `buildingName: 'Building / Apartment (optional)'` to `fields` and `optionalFields` while preserving the `"Pin Delivery Location"` workflow and Tamil Nadu location validation.

3. **`src/components/RouteMap.jsx`**
   - Configured Google Maps native light `roadmap` default with `mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'] }`, `clickableIcons: true`, `zoomControl: true`, `mapTypeControl: true`, `fullscreenControl: true`, and `streetViewControl: false`.

4. **`services/delivery.js`**
   - Extended `addressSnapshot` optional-field persistence and `lines` formatting to store `buildingName`, `premise`, `subpremise`, `country`, `placeId`, and `plusCode` alongside the exact confirmed coordinates.

---

## 2. Google Maps Platform API Requirements

For full live Google Maps functionality in Preview and Production, the configured `VITE_GOOGLE_MAPS_API_KEY` must have the following APIs enabled in Google Cloud Console:
- **Maps JavaScript API** (interactive `roadmap` / `hybrid` map, POIs, `clickableIcons`)
- **Geocoding API** (reverse geocoding on pin drag / GPS lock and `ROOFTOP` / `locationType` precision checks)
- **Places API (New)** (`AutocompleteSuggestion.fetchAutocompleteSuggestions` with session tokens and Tamil Nadu `locationBias`)
- **Routes API / Directions API** (in-app turn-by-turn delivery navigation)

---

## 3. Verified Automated Checks (Local)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | Passed (0 errors, 0 warnings) |
| Production Build | `npm run build` | Passed in `6.34s` (`195` modules; `EntranceMap-*.js` `30.25 kB`, `index-*.js` `354.05 kB`) |
| Dependency Audit | `npm audit --omit=dev` | `found 0 vulnerabilities` |
| Regression Suite | `npm test` | `29` passed, `0` failed, `0` skipped (`duration_ms 138759.9965`) |

---

## 4. Vercel Preview Deployment Verification

- **Deployment:** `dpl_9nzndzaqGEEL6nmSfcY43Pvbtbs5` (`target: preview`, `status: ● Ready`, `build duration: 16s`)
- **Preview Alias:** `https://chefnavi-git-feature-pin-del-c93420-naveen-ms-projects-7ce9cbd6.vercel.app`
- **`GET /api/health`:** `{"status":"ok","service":"CHEFNAVI API","db":"disconnected","timestamp":"2026-12-26T06:21:42.093Z"}`
- **`GET /api/health/ready`:** `{"status":"ready","db":"connected","timestamp":"2026-12-26T06:21:56.605Z"}`

---

## 5. Remaining Manual Verification Required Before Production Approval

1. **Interactive Browser Check on Preview (`chefnavi-337z2k6n9-naveen-ms-projects-7ce9cbd6.vercel.app`):**
   - Sign in through Vercel Deployment Protection and test `"Pin Delivery Location"` with the live `VITE_GOOGLE_MAPS_API_KEY`:
     - Verify native Light `Roadmap` theme, `Hybrid` toggle, POI icons/labels, and `clickableIcons`.
     - Verify Places Autocomplete (New) suggestions in Tamil Nadu and building/street/Plus Code autofill.
     - Verify `buildingName` persistence through checkout.
2. **Physical Smartphone GPS Verification:**
   - Test actual device GPS lock, accuracy warning (`> 100 m`), and live rider/customer tracking on a physical smartphone (not yet tested on real hardware).

---

## 6. Next Step

Await explicit owner approval before merging `feature/pin-delivery-location` into `main` or deploying to Production.

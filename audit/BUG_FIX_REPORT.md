# CHEFNAVI — Bug Fix Report

**Branch:** `fix-production-remediation`  
**Date:** 2026-12-25  

---

## Summary of Remediated Issues

### BUG-001 — Missing `pickupLocation` & `geo` on Seeded Restaurants
- **Original problem:** Seeded restaurants `CN-IND-01` and `CN-KOR-02` lacked `pickupLocation` and `geo` GeoJSON coordinates, causing `services/checkout.js:65-66` to reject all customer checkouts with HTTP 409.
- **Root cause:** `seed.js:287-314` inserted demo restaurants without `pickupLocation` or `geo`.
- **Modified files:** `seed.js`, `scripts/migrate-delivery.js`
- **Implemented fix:** Added explicit `pickupLocation` (`{ lat, lng }`) and GeoJSON `geo` (`{ type: 'Point', coordinates: [lng, lat] }`) to `CN-IND-01` and `CN-KOR-02` in `seed.js`, and added an opt-in demo backfill in `scripts/migrate-delivery.js` restricted solely to `CN-IND-01` and `CN-KOR-02` where `geo: null` and `pickupLocation.lat: null`. Real restaurants are never given invented coordinates.
- **Test evidence:** `tests/delivery.test.js` (15/15 passing) and `tests/browser.test.js` (passing).
- **Status:** **Fixed** (local code + idempotent migration ready; production DB untouched awaiting approval).

### BUG-002 — Regional Mismatch Between Seed Data (Bengaluru) & Service Area (Tamil Nadu)
- **Original problem:** Seeded restaurants and delivery partners were in Bengaluru while `LocationPicker.jsx` and `services/delivery.js` enforce Tamil Nadu bounds (`8.0..13.6, 76.1..80.4`).
- **Root cause:** Sample seed data was written for Bengaluru while geospatial delivery validation was scoped to Tamil Nadu.
- **Modified files:** `seed.js`
- **Implemented fix:** Aligned `CN-IND-01` (RS Puram, Coimbatore: `11.0085, 76.9510`), `CN-KOR-02` (Gandhipuram, Coimbatore: `11.0183, 76.9685`), sample riders (`TN-38` / `TN-37`), and sample orders to Coimbatore, Tamil Nadu.
- **Test evidence:** `tests/delivery.test.js` and `tests/browser.test.js` passing.
- **Status:** **Fixed** (subject to confirmation of actual production restaurant pickup addresses).

### BUG-003 — Guest Cart Button Hidden in Navbar
- **Original problem:** Unauthenticated customers could add dishes to the cart (`localStorage`) but could not see or open the Cart button in `Navbar.jsx`.
- **Root cause:** `src/components/Navbar.jsx:213` guarded the Cart button with `{user && (...)}`.
- **Modified files:** `src/components/Navbar.jsx`
- **Implemented fix:** Changed condition to `{(!user || user.role === 'customer') && (...)}` so guests and customers see the Cart button and item count, while partner/admin roles do not.
- **Test evidence:** Verified in `tests/remediation.test.js` (guest adds dish, Cart badge updates to `1`, CartDrawer opens).
- **Status:** **Fixed**

### BUG-004 — Missing Direct URL Routing & Role Guards
- **Original problem:** Direct navigation to `/admin`, `/delivery`, `/restaurant`, or `/nonexistent` rendered the customer storefront without route handling or 404 fallback.
- **Root cause:** `src/App.jsx` managed views only via local React state instead of `react-router-dom`.
- **Modified files:** `src/main.jsx`, `src/App.jsx`, `src/components/PartnerPortalModal.jsx`
- **Implemented fix:** Wrapped `<App />` in `BrowserRouter` (`src/main.jsx`) and added route handling in `src/App.jsx` for `/`, `/admin` (renders `AdminPanel` only when `user?.role === 'admin'`, otherwise `AdminLogin`), `/delivery` and `/restaurant` (render respective dashboard only for authenticated matching role, otherwise `PartnerPortalModal` with `initialRole`), and `*` (dedicated 404 page).
- **Test evidence:** Verified in `tests/remediation.test.js` (`/admin`, `/delivery`, `/nonexistent-page`).
- **Status:** **Fixed**

### BUG-005 — Same-Origin WebSocket Errors on Vercel Serverless
- **Original problem:** `src/useDeliveryEvents.js` always attempted same-origin `socket.io-client` WebSocket connections even on Vercel serverless (`api/index.js`), where Socket.IO is not hosted.
- **Root cause:** `useDeliveryEvents.js:8` called `io(import.meta.env.VITE_SOCKET_URL || undefined)` unconditionally.
- **Modified files:** `src/useDeliveryEvents.js`
- **Implemented fix:** Dynamically imports `socket.io-client` only when `VITE_SOCKET_URL` is set or on `localhost`/`127.0.0.1`; otherwise uses an adaptive 12s visibility-aware polling fallback with `online`/`visibilitychange` listeners, debounced emission, and clean unmount cleanup.
- **Test evidence:** `npm run build` cleanly splits `realtime` chunk; `tests/delivery.test.js` & `tests/browser.test.js` pass with local Socket.IO preserved.
- **Status:** **Fixed**

### BUG-006 — Failing Checkout & Address Picker E2E Tests
- **Original problem:** `tests/browser.test.js` and `tests/pin.test.js` failed with timeouts on `Select on Map`, `#checkout-form input[name=houseNumber]`, and `.pin-confirmed`.
- **Root cause:** `LocationPicker.jsx` had replaced `EntranceMap` with `GooglePinModal` (removing `Select on Map` label, `name={key}` on inputs, `.pin-confirmed` class, and Leaflet/OpenMaps fallback on `gm_authFailure`).
- **Modified files:** `src/components/LocationPicker.jsx`
- **Implemented fix:** Restored `Select on Map` trigger, `name={key}` on all address inputs, `.pin-confirmed` status indicator, and lazy-loaded `EntranceMap` (which supports Google Maps + automatic Leaflet/OpenMaps fallback and `PinMap` re-export).
- **Test evidence:** `tests/pin.test.js` and `tests/browser.test.js` now pass.
- **Status:** **Fixed**

### BUG-007 — 15.6s Serverless Cold Start (`ensureReady` + `seedDatabase`)
- **Original problem:** `api/index.js` awaited `ensureReady()` (including `Model.init()` across 6 models and `seedDatabase()`) on every cold start and on `/api/health`.
- **Root cause:** `server.js:107-118` ran `seedDatabase()` unconditionally during startup.
- **Modified files:** `server.js`, `api/index.js`
- **Implemented fix:** Skipped `Model.init()` and `seedDatabase()` in `NODE_ENV === 'production'` inside `ensureReady()`, keeping `npm run seed` explicit; separated `/api/health` (fast liveness with `db` state) from `/api/health/ready` (verifies `mongoose.connection.readyState === 1`, returning 503 if unavailable).
- **Test evidence:** Verified `/api/health` and `/api/health/ready` in `tests/remediation.test.js`.
- **Status:** **Fixed** (awaiting Vercel redeploy to measure production cold-start delta).

### BUG-008 — Mobile Navigation, Search & WhatsApp FAB Overlap
- **Original problem:** Mobile (`390px`) hid nav links and dish search with no mobile menu, and the floating WhatsApp button overlapped the hero dish image.
- **Root cause:** `Navbar.jsx` and `index.css` hid `.primary-nav` and `.nav-search` on narrow screens without a mobile drawer; WhatsApp FAB used fixed inline positioning.
- **Modified files:** `src/components/Navbar.jsx`, `src/App.jsx`, `src/index.css`
- **Implemented fix:** Added `.mobile-menu-btn` and `.mobile-drawer` with mobile search and nav links; prevented `.nav-actions` wrapping on narrow viewports; moved WhatsApp FAB styles to `.whatsapp-fab` with compact mobile sizing.
- **Test evidence:** Verified mobile toggle, search input, and `scrollWidth <= innerWidth` at `390×844` in `tests/remediation.test.js` and `tests/pin.test.js`.
- **Status:** **Fixed**

### BUG-009 — Mass Assignment in Dish & Admin CRUD Routes
- **Original problem:** `dishRoutes.js` and `adminRoutes.js` passed raw `req.body` to `Model.create` and `findByIdAndUpdate`.
- **Root cause:** No per-resource field whitelist in `dishRoutes.js` or `registerCrud`.
- **Modified files:** `routes/dishRoutes.js`, `routes/adminRoutes.js`
- **Implemented fix:** Added `pickDish` in `dishRoutes.js` and `pickFields(body, allowedFields)` in `registerCrud` for `/restaurants`, `/categories`, `/delivery-partners`, and `/coupons`.
- **Test evidence:** Verified in `tests/security.test.js` (`admin and dish CRUD endpoints ignore mass-assigned protected fields`).
- **Status:** **Fixed**

### BUG-010 — 6 ESLint Warnings in Partner Dashboards
- **Original problem:** `npm run lint` reported 6 `no-unused-vars` warnings in `DeliveryDashboard.jsx` and `RestaurantDashboard.jsx`.
- **Root cause:** Unused variables/imports left over from previous edits.
- **Modified files:** `src/components/DeliveryDashboard.jsx`, `src/components/RestaurantDashboard.jsx`
- **Implemented fix:** Removed unused `manualPoint`, `setManualPoint` call, `EntranceMap`, `entrance`, `pickupMap`, `setPickupMap`, `locatePickup`, and `findingPickup`.
- **Test evidence:** `npm run lint` exits 0 with **0 errors and 0 warnings**.
- **Status:** **Fixed**

# CHEFNAVI — Prioritized Fix Implementation Plan

This plan sequences fixes from **P0 (Production Blockers)** to **P3 (Cleanup & Hardening)**. **No application source files have been modified yet** — awaiting your approval before execution.

---

## Phase 1 — P0 Critical Production Blockers
1. **Fix Seeded Restaurant Coordinates & Regional Alignment (`BUG-001`, `BUG-002`)**
   - **Files:** `seed.js`, `scripts/migrate-delivery.js`
   - **Action:**
     - Update seeded restaurants (`CN-IND-01`, `CN-KOR-02`) and sample riders in `seed.js` to Tamil Nadu coordinates (e.g., Coimbatore / Chennai) with valid `pickupLocation` and `geo` GeoJSON points so `checkout.js:65` and 30 km `$geoNear` dispatch work immediately.
     - Add a safe idempotent backfill in `migrate-delivery.js` for any existing seeded restaurant with `pickupLocation.lat == null`.

## Phase 2 — P1 High-Priority Functional & E2E Fixes
2. **Restore Guest Cart Access (`BUG-003`)**
   - **Files:** `src/components/Navbar.jsx`
   - **Action:** Show the Cart button for guests as well as signed-in customers (hiding only for `admin`/`restaurant`/`delivery` roles).
3. **Add Direct URL Routing & 404 Fallback (`BUG-004`)**
   - **Files:** `src/App.jsx`, `src/main.jsx`
   - **Action:** Use `react-router-dom` (already installed in `package.json`) so `/admin`, `/delivery`, `/restaurant`, and `*` (404) render the appropriate portal/view on direct navigation and refresh.
4. **Fix Serverless Socket.IO Handling (`BUG-005`)**
   - **Files:** `src/useDeliveryEvents.js`
   - **Action:** Only connect `socket.io-client` when `VITE_SOCKET_URL` is configured (or on localhost), avoiding failing WebSocket attempts on Vercel serverless.
5. **Fix Failing Playwright E2E Tests (`BUG-006`)**
   - **Files:** `tests/browser.test.js`, `tests/pin.test.js`, and/or `src/components/CartDrawer.jsx`, `src/components/LocationPicker.jsx`
   - **Action:** Diagnose why `#checkout-form input[name=houseNumber]` and `Select on Map` timed out under mobile touch events and ensure 25/25 `npm test` pass.

## Phase 3 — P2 Security, Performance & Mobile UX
6. **Eliminate 15.6s Serverless Cold Start (`BUG-007`, `PERF-001`)**
   - **Files:** `server.js`
   - **Action:** Skip `seedDatabase()` in `NODE_ENV === 'production'` during `ensureReady()`, keeping seeding as an explicit CLI (`npm run seed`).
7. **Bundle Splitting & Image Optimization (`PERF-002`, `PERF-004`, `PERF-005`)**
   - **Files:** `src/App.jsx`, `src/components/PopularGallery.jsx`
   - **Action:** Lazy-load `AdminPanel`, `RestaurantDashboard`, `DeliveryDashboard`, and `PartnerPortalModal`; add `loading="lazy"` + smaller `w=480` image URLs in `PopularGallery.jsx`.
8. **Mobile Navigation & WhatsApp FAB Placement (`BUG-008`)**
   - **Files:** `src/components/Navbar.jsx`, `src/index.css`, `src/components/Footer.jsx`
   - **Action:** Add a compact mobile menu/search toggle for `<768px` and adjust floating WhatsApp button offset so it doesn't cover the hero image.
9. **Input Whitelisting & Dependency Security (`BUG-009`, `SEC-001`, `SEC-004`)**
   - **Files:** `routes/dishRoutes.js`, `routes/adminRoutes.js`, `routes/customerRoutes.js`, `package.json`
   - **Action:** Whitelist allowed fields in `dishRoutes.js` and `registerCrud`; validate `avatar` and `orderId` in `customerRoutes.js`; replace `xlsx` with `exceljs` or safe CSV export and run `npm audit fix` / upgrade `mongoose`.
10. **Error Boundary & Unbounded Admin Queries (`PERF-003`)**
    - **Files:** `src/App.jsx`, `routes/adminRoutes.js`
    - **Action:** Wrap app in a React Error Boundary; convert `adminRoutes.js` dashboard/payment stats to MongoDB aggregations and paginate order lists.

## Phase 4 — P3 Code Quality Cleanup
11. **Resolve ESLint Warnings (`BUG-010`)**
    - **Files:** `src/components/DeliveryDashboard.jsx`, `src/components/RestaurantDashboard.jsx`
    - **Action:** Remove the 6 unused variables/imports so `npm run lint` reports 0 errors and 0 warnings.

---

### Verification After Fixes
- `npm run lint` → 0 errors, 0 warnings
- `npm test` → 25/25 passing
- `npm run build` → clean production build
- `npm audit --omit=dev` → 0 Critical/High vulnerabilities

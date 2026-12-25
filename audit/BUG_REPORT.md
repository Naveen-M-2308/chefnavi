# CHEFNAVI — Bug Report

---

### BUG-001
- **Issue ID:** BUG-001
- **Module name:** Checkout / Seed Data / Restaurant Pickup
- **Issue description:** Seeded restaurants in production have `pickupLocation: { lat: null, lng: null }` and no `geo` coordinates, blocking all customer checkouts.
- **Severity:** Critical
- **Affected file and line number:** `seed.js:287-314`, `services/checkout.js:65-66`
- **Steps to reproduce:**
  1. Query `GET https://chefnavi.vercel.app/api/restaurants`.
  2. Add any dish from the default seeded restaurant (`CN-IND-01`) to cart and attempt `POST /api/orders` or `POST /api/create-order`.
- **Actual result:** `/api/restaurants` returns `pickupLocation: { lat: null, lng: null }`. `checkout.js:65-66` throws HTTP 409: `"This kitchen has not set its pickup entrance yet. Please choose another restaurant."`
- **Expected result:** Default seeded restaurants should include valid GeoJSON `geo` and `pickupLocation` coordinates so customer orders and 30 km rider dispatch work out of the box.
- **Supporting evidence:** Live probe of `https://chefnavi.vercel.app/api/restaurants` returned `{"restaurants":[{"pickupLocation":{"lat":null,"lng":null},"isApproved":true,...`.
- **Root cause:** `seed.js:287-314` inserts `CN-IND-01` and `CN-KOR-02` without `pickupLocation` or `geo`.
- **Recommended solution:** Add valid `pickupLocation` and `geo` coordinates to seeded restaurants in `seed.js` (and backfill existing null records in `migrate-delivery.js` or a one-time migration).
- **Verification method:** Call `GET /api/restaurants` and verify `pickupLocation.lat` / `lng` are non-null numbers; complete a local COD checkout test against seeded data.

---

### BUG-002
- **Issue ID:** BUG-002
- **Module name:** Google Maps / Location / Seed Data
- **Issue description:** Seeded restaurants are located in Bengaluru (`KA`), while customer delivery pin validation strictly enforces Tamil Nadu bounds.
- **Severity:** Critical
- **Affected file and line number:** `seed.js:287-314`, `src/components/LocationPicker.jsx:19-21`, `services/delivery.js:67-69`
- **Steps to reproduce:**
  1. Inspect seeded restaurants in `seed.js:287-314` (`Indiranagar`, `Koramangala`, `Bengaluru`).
  2. Inspect `isInsideTamilNadu(lat, lng)` in `LocationPicker.jsx:19` (`lat >= 8.0 && lat <= 13.6 && lng >= 76.1 && lng <= 80.4`) and `services/delivery.js:67`.
  3. Attempt to pin a customer address in Bengaluru or dispatch a Coimbatore/Chennai rider to a Bengaluru restaurant (>30 km).
- **Actual result:** Bengaluru addresses are rejected by `isInsideTamilNadu()`, and Tamil Nadu customer pins are >30 km away from Bengaluru restaurants (excluded by `services/dispatch.js` 30 km `$geoNear`).
- **Expected result:** Seeded restaurants, delivery partners, and service area bounds must align in the same region (Tamil Nadu, e.g., Coimbatore / Chennai).
- **Supporting evidence:** `seed.js:291-312` vs `services/delivery.js:67-69`.
- **Root cause:** Sample seed data was written for Bengaluru while geospatial delivery validation was later scoped to Tamil Nadu.
- **Recommended solution:** Update `seed.js` restaurants and riders to Tamil Nadu locations (e.g., Coimbatore / Chennai) with matching `geo` and `pickupLocation` coordinates.
- **Verification method:** Run `tests/delivery.test.js` and verify a Tamil Nadu customer order is discoverable within 30 km by a Tamil Nadu rider.

---

### BUG-003
- **Issue ID:** BUG-003
- **Module name:** Customer Module / Navigation / Cart
- **Issue description:** Cart button is hidden for unauthenticated (guest) users in `Navbar.jsx`, even though guests can add items to cart and backend supports guest checkout.
- **Severity:** High
- **Affected file and line number:** `src/components/Navbar.jsx:213-218`, `src/App.jsx:127-135`
- **Steps to reproduce:**
  1. Open `https://chefnavi.vercel.app/` without signing in.
  2. Click `+ Add` on any dish card.
  3. Look at the top navigation bar for the Cart icon.
- **Actual result:** `addToCart` saves the item to `localStorage`, but `{user && (<button ... Cart ... />)}` in `Navbar.jsx:213` hides the Cart button completely. Guests cannot view cart or proceed to checkout.
- **Expected result:** Cart button with item count badge should be visible to all users (guests and signed-in users), or clicking `+ Add` should clearly prompt sign-in if guest checkout is not desired.
- **Supporting evidence:** `Navbar.jsx:213` (`{user && (...)}`), `routes/orderRoutes.js:21` (`optionalAuth`), and `live-desktop.png` screenshot showing no Cart button when signed out.
- **Root cause:** Conditional `{user && ...}` wrapper around the Cart button in `Navbar.jsx:213`.
- **Recommended solution:** Remove the `user &&` guard on the Cart button in `Navbar.jsx:213` (and hide it only for `admin`/`restaurant`/`delivery` roles if desired).
- **Verification method:** Load storefront logged out, click `+ Add`, verify Cart badge increments to `1`, and click Cart to open `CartDrawer`.

---

### BUG-004
- **Issue ID:** BUG-004
- **Module name:** Frontend Routing / Admin & Partner Portals
- **Issue description:** Direct URL navigation to `/admin`, `/delivery`, `/restaurant`, or unknown paths (`/nonexistent`) always renders the customer home storefront without route handling or 404 feedback.
- **Severity:** High
- **Affected file and line number:** `src/App.jsx:1-620`, `vercel.json:14-16`, `package.json:45`
- **Steps to reproduce:**
  1. Navigate directly to `https://chefnavi.vercel.app/admin`, `/delivery`, or `/nonexistent`.
- **Actual result:** All routes return HTTP 200 (via Vercel SPA rewrite) and render the exact same customer storefront (`textLen: 2161`).
- **Expected result:** `/admin` should open `AdminLogin` (or `AdminPanel` if authenticated), `/delivery` and `/restaurant` should open the respective portal/login, and unknown paths should show a clean 404 view with a link back to home.
- **Supporting evidence:** Live Playwright `directRoutes` output in `live-audit.json` and absence of `BrowserRouter`/`Routes` in `src/App.jsx` despite `react-router-dom` being listed in `package.json`.
- **Root cause:** `App.jsx` manages views solely via React `useState` (`adminOpen`, `roleView`) instead of reading `window.location.pathname` or `react-router-dom`.
- **Recommended solution:** Wire `react-router-dom` (or `window.location.pathname` sync) for `/`, `/admin`, `/delivery`, `/restaurant`, and a `*` 404 fallback.
- **Verification method:** Visit `/admin`, `/delivery`, `/nonexistent` directly in browser and verify each renders the expected view.

---

### BUG-005
- **Issue ID:** BUG-005
- **Module name:** Real-Time Sync / Vercel Serverless
- **Issue description:** `useDeliveryEvents.js` attempts WebSocket connections to the same origin on Vercel, where `api/index.js` does not run Socket.IO.
- **Severity:** High
- **Affected file and line number:** `src/useDeliveryEvents.js:8-10`, `api/index.js:1-13`
- **Steps to reproduce:**
  1. Deploy to Vercel without `VITE_SOCKET_URL`.
  2. Open `OrdersModal`, `DeliveryDashboard`, or `AdminPanel`.
- **Actual result:** `io(undefined, { transports: ['websocket'] })` tries to open `wss://chefnavi.vercel.app/socket.io/...`, which fails because Vercel Serverless Functions (`api/index.js`) do not attach `services/realtime.js` or support WebSocket servers.
- **Expected result:** On serverless deployments without an external `VITE_SOCKET_URL`, Socket.IO should not attempt failing WebSocket connections, and dashboards/tracking should cleanly rely on adaptive polling.
- **Supporting evidence:** `api/index.js:1-13` exports `app(req, res)` without calling `createServer()`; `useDeliveryEvents.js:8` passes `import.meta.env.VITE_SOCKET_URL || undefined`.
- **Root cause:** `useDeliveryEvents.js` assumes a Socket.IO server is always mounted on the same origin when `VITE_SOCKET_URL` is empty.
- **Recommended solution:** Only initialize `io()` when `VITE_SOCKET_URL` is explicitly set (or when running on localhost/non-serverless), and ensure polling intervals handle live sync when WebSockets are disabled.
- **Verification method:** Open `OrdersModal` / `DeliveryDashboard` on Vercel and confirm zero `/socket.io` WebSocket errors in browser DevTools Network/Console.

---

### BUG-006
- **Issue ID:** BUG-006
- **Module name:** Automated E2E Tests / Checkout & Address Picker
- **Issue description:** Two Playwright E2E tests in `tests/` fail with element timeouts.
- **Severity:** High
- **Affected file and line number:** `tests/browser.test.js:76`, `tests/pin.test.js:42`
- **Steps to reproduce:**
  1. Run `npm test` (`node --test --test-concurrency=1 tests/*.test.js`).
- **Actual result:**
  - `tests/browser.test.js:8` fails at line 76: `TimeoutError: waiting for locator('#checkout-form input[name=houseNumber]')`.
  - `tests/pin.test.js:6` fails at line 42: `TimeoutError: waiting for getByRole('button', { name: 'Select on Map', exact: true })`.
- **Expected result:** Both E2E tests should pass reliably.
- **Supporting evidence:** `npm test` output: `23 pass, 2 fail`.
- **Root cause:** In `CartDrawer.jsx`, `Select on Map` / `#checkout-form input[name=houseNumber]` timing or selector/state transition after tapping `Proceed to Checkout` (e.g., `LocationPicker` rendering or test `customer` cookie/state not opening checkout form in time).
- **Recommended solution:** Debug `CartDrawer.jsx` + `LocationPicker.jsx` checkout form render under mobile touch events and align test/UI selectors so both tests pass consistently.
- **Verification method:** Run `npm test` and confirm 25/25 tests pass.

---

### BUG-007
- **Issue ID:** BUG-007
- **Module name:** Production Reliability / Performance / Serverless Cold Start
- **Issue description:** Vercel serverless cold start takes ~15.6 seconds due to running model index initialization and `seedDatabase()` on every cold start.
- **Severity:** Medium
- **Affected file and line number:** `server.js:107-118`, `api/index.js:4-5`
- **Steps to reproduce:**
  1. Hit `GET https://chefnavi.vercel.app/api/health` on a cold serverless instance.
- **Actual result:** `/api/health` took **15,654 ms** to respond.
- **Expected result:** `/api/health` should respond in <1–2 seconds; `seedDatabase()` should not execute 6 sequential queries on every production cold start.
- **Supporting evidence:** Live probe output: `/api/health 200 15654ms`.
- **Root cause:** `ensureReady()` in `server.js:108-118` awaits `connectDB()`, `Model.init()` for 6 models, and `seedDatabase()` before serving any request (including `/api/health`).
- **Recommended solution:** Skip `seedDatabase()` in production (`NODE_ENV === 'production'`) unless explicitly triggered via `npm run seed` or an admin/CLI flag, and serve `/api/health` fast.
- **Verification method:** Redeploy to Vercel and measure cold-start `/api/health` response time.

---

### BUG-008
- **Issue ID:** BUG-008
- **Module name:** UI/UX / Mobile Responsiveness
- **Issue description:** On mobile (`390×844`), navigation links and dish search are hidden without a mobile menu, and the floating WhatsApp button overlaps the hero food image.
- **Severity:** Medium
- **Affected file and line number:** `src/components/Navbar.jsx:130-185`, `src/index.css` (mobile media queries), `src/components/Footer.jsx` (WhatsApp FAB)
- **Steps to reproduce:**
  1. Open `https://chefnavi.vercel.app/` at `390×844` viewport.
- **Actual result:** `.primary-nav` and `.nav-search` are hidden with no hamburger menu or mobile search input; the green WhatsApp floating button sits directly on top of the hero dish image.
- **Expected result:** Mobile users should have a compact menu/search toggle and the floating WhatsApp button should not obscure primary hero visuals.
- **Supporting evidence:** `live-mobile.png` screenshot.
- **Root cause:** Responsive CSS hides desktop nav/search on narrow viewports without providing a mobile drawer, and the fixed-position WhatsApp button has fixed bottom-right coordinates.
- **Recommended solution:** Add a lightweight mobile menu/search toggle in `Navbar.jsx` and adjust WhatsApp FAB placement/z-index or hide it until scrolled past the hero.
- **Verification method:** Re-capture `390×844` screenshot and verify nav/search accessibility and hero clarity.

---

### BUG-009
- **Issue ID:** BUG-009
- **Module name:** Security / Backend API Input Validation
- **Issue description:** `dishRoutes.js` and `adminRoutes.js` pass raw `req.body` directly to `Model.create(req.body)` and `Model.findByIdAndUpdate(id, req.body)` without field whitelisting.
- **Severity:** Medium
- **Affected file and line number:** `routes/dishRoutes.js:55,65`, `routes/adminRoutes.js:383,392`
- **Steps to reproduce:**
  1. Inspect `POST /api/dishes`, `PUT /api/dishes/:id`, and `registerCrud` in `routes/adminRoutes.js`.
- **Actual result:** Any schema field (e.g., `rating`, `reviewCount`, `createdAt`, `earnings`, `completedDeliveries`) sent in `req.body` is written directly to MongoDB.
- **Expected result:** Explicitly whitelist allowed fields per resource (similar to `menuData` in `routes/restaurantRoutes.js:18-19`).
- **Supporting evidence:** `routes/dishRoutes.js:55,65` and `routes/adminRoutes.js:383,392`.
- **Root cause:** Generic `registerCrud` helper and dish routes pass `req.body` un-filtered.
- **Recommended solution:** Introduce per-model `pick(req.body, ALLOWED_FIELDS)` whitelisting in `dishRoutes.js` and `registerCrud`.
- **Verification method:** Add unit/API test verifying disallowed fields (e.g. `completedDeliveries` on rider update or `rating` on dish create) are ignored.

---

### BUG-010
- **Issue ID:** BUG-010
- **Module name:** Code Quality / ESLint
- **Issue description:** 6 unused variable/import warnings reported by ESLint in partner dashboards.
- **Severity:** Low
- **Affected file and line number:** `src/components/DeliveryDashboard.jsx:72`, `src/components/RestaurantDashboard.jsx:4,21,95`
- **Steps to reproduce:** Run `npm run lint`.
- **Actual result:** 6 `no-unused-vars` warnings (`manualPoint`, `EntranceMap`, `entrance`, `pickupMap`, `setPickupMap`, `locatePickup`).
- **Expected result:** 0 ESLint errors and 0 warnings.
- **Supporting evidence:** `npm run lint` output (`✖ 6 problems (0 errors, 6 warnings)`).
- **Root cause:** Leftover state/imports from UI refactoring.
- **Recommended solution:** Remove unused imports/variables in both files.
- **Verification method:** Run `npm run lint` and confirm 0 problems.

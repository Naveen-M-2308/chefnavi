# CHEFNAVI — Automated & Live Test Results

**Execution Date:** 2026-12-25  

---

## 1. Local Static & Build Checks

| Check | Command | Result | Details |
|---|---|---|---|
| ESLint | `npm run lint` | **PASS (with warnings)** | 0 errors, 6 `no-unused-vars` warnings (`DeliveryDashboard.jsx:72`, `RestaurantDashboard.jsx:4,21,95`) |
| Production Build | `npm run build` | **PASS** | Vite v6.4.6 built 182 modules in 14.63s (`dist/`) |
| Dependency Audit | `npm audit --omit=dev` | **FAIL (5 vulns)** | 2 Critical (`mongodb`), 1 High (`xlsx`), 2 Moderate (`uuid`) |

---

## 2. Automated Test Suite (`npm test` -> `node --test --test-concurrency=1 tests/*.test.js`)

**Summary:** 25 tests run | **23 Passed** | **2 Failed** | Duration: 151.6s

### Passed Suites
1. **Delivery dispatch and checkout (`tests/delivery.test.js`) — 14/14 PASSED:**
   - Approval, dedicated login, offline and role boundaries
   - Authenticated incoming offer and reconnect
   - Payment, exact coordinates and private address checks
   - Coupon minimum, maximum discount and stale total checks before order creation
   - 5, 15 and exactly 30 km sorted, 30.1 km excluded, offers redacted
   - Decline and timeout release only that rider's offer
   - Concurrent accepts, active order restored, secrets hidden
   - Status guard, pickup code and live delivery
   - OTP lockout, expiry, refresh, cash collection and payout exactly once
   - Legacy recovery, ambiguous address, admin settings and customer pin confirmation
   - Guest tracking requires the device token and protects the confirmed pin
   - Stale GPS blocks discovery, self-accept and admin assignment
   - Admin assignment withdraws competing offer, issue resolution, release and adjustments
   - Migration copies an existing pin once and preserves confirmed locations
2. **Rider GPS (`tests/rider-gps.test.js`) — 1/1 PASSED:**
   - Rider GPS recovery, quality checks and one-click Go online
3. **Security & Checkout (`tests/security.test.js`) — 6/6 PASSED:**
   - Kitchens can edit only their menu and cannot move a dish
   - Parallel COD retries, edited payload, payment override, guest cookie and tracking
   - Browser session, CSRF, login challenge, logout and revocation
   - Backups restore data and indexes only to a new recovery database
   - Paid order requires authenticated capture and stays bound to original user, price and pin
   - Refund stays pending until full confirmed amount, resists out-of-order events

### Failed Tests
1. **`tests/browser.test.js:8` — `Responsive rider site, GPS, routes, reconnection and handoff` (FAILED, 54.8s)**
   - Error: `TimeoutError: locator.fill: Timeout 16000ms exceeded. waiting for locator('#checkout-form input[name=houseNumber]')` at `tests/browser.test.js:76:72`.
2. **`tests/pin.test.js:6` — `Address picker switches to open maps, auto-fills the final pin and saves the same entrance` (FAILED, 26.8s)**
   - Error: `TimeoutError: locator.tap: Timeout 15000ms exceeded. waiting for getByRole('button', { name: 'Select on Map', exact: true })` at `tests/pin.test.js:42:91`.

---

## 3. Live Production Inspection (`https://chefnavi.vercel.app/`)

### HTTP Endpoint Probes
| Endpoint / Route | Status | Latency | Observation |
|---|---:|---:|---|
| `GET /` | 200 | 267 ms | Security headers present (`HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`) |
| `GET /api/health` | 200 | **15,654 ms** | Cold start delay (`seedDatabase()` + DB connect + index init) |
| `GET /api/dishes` | 200 | 1,844 ms | Returns seeded dishes |
| `GET /api/restaurants` | 200 | 670 ms | **Confirmed Bug:** `pickupLocation: { lat: null, lng: null }` |
| `GET /api/auth/session` | 200 | 480 ms | Returns `{ user: null }` |
| `GET /api/admin/dashboard` | 401 | 473 ms | Properly rejects unauthenticated request |
| `GET /admin`, `/delivery`, `/nonexistent` | 200 | 267 ms | All render storefront SPA (`App.jsx` has no URL router) |

### Headless Edge Playwright Responsive Checks
- **Viewports tested:** `1440×900`, `1280×800`, `768×1024`, `390×844`
- **Horizontal overflow:** `false` on all 4 viewports (`scrollWidth === innerWidth`).
- **Console errors / Page errors / HTTP >=400 on initial load:** `0` across all 4 viewports.
- **UI observations:** Cart button missing when logged out (`Navbar.jsx:213`); mobile hides nav links and search; WhatsApp FAB overlaps hero image on `390×844`.

---

## 4. Tooling Limitations & Untested Scope
- **Chrome DevTools MCP:** Unavailable (`DevToolsActivePort` ENOENT); substituted headless Microsoft Edge via `playwright-core`.
- **Lighthouse CLI:** Not available in this run.
- **Live Authenticated Flows (OTP email send, Razorpay payment capture, Admin login MFA, Live Rider GPS):** Not executed on production to respect non-destructive audit rules (no real orders/OTPs/payments).

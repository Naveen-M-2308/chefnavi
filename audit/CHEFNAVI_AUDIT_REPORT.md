# CHEFNAVI — Complete Production Readiness Audit Report

**Project:** ChefNavi (`chefnavi` v1.0.0)  
**Production URL:** https://chefnavi.vercel.app/  
**Audit Date:** 2026-12-25  
**Tech Stack:** React 19 + Vite 6 + Tailwind CSS v4 (Frontend), Node.js / Express 4 + MongoDB / Mongoose 8 (Backend), Google Maps / Leaflet + Valhalla (Maps), Razorpay (Payments), Vercel Serverless (`api/index.js`).

---

## 1. Executive Summary & Production Readiness Score

### Production Readiness Score: **54 / 100 (Not Ready for Unattended Production Traffic)**

| Category | Score | Weight | Key Evidence |
|---|---:|---:|---|
| Core Checkout & Geospatial Seed Data | 25/100 | 25% | Seeded restaurants lack `pickupLocation`/`geo` (`{lat:null,lng:null}`) and are in Bengaluru while checkout enforces Tamil Nadu bounds — live checkout fails with HTTP 409. |
| Live Site & UI/UX (Desktop + Mobile) | 60/100 | 15% | Desktop & mobile render with 0 horizontal overflow, but guest Cart button is hidden in `Navbar.jsx`, mobile hides nav/search, `/admin` & `/delivery` direct URLs don't route, and WhatsApp FAB overlaps hero image on mobile. |
| Real-Time & Serverless Architecture | 40/100 | 15% | `api/index.js` runs Express serverless without Socket.IO; `useDeliveryEvents.js` attempts WebSocket to same origin (`VITE_SOCKET_URL` unset), and cold start on `/api/health` took **15,654 ms** due to `seedDatabase()` running on cold start. |
| Security & Dependency Hygiene | 72/100 | 20% | Strong auth, HMAC OTPs, timing-safe Razorpay verification, CSRF `X-ChefNavi` header, and rate limiting. However, `npm audit --omit=dev` reports **5 vulnerabilities (2 Critical, 1 High, 2 Moderate)**, `Access-Control-Allow-Origin: *` on static, and `adminRoutes.js` has unvalidated `req.body` mass-assignment in `registerCrud` and `dishRoutes.js`. |
| Automated Testing & Code Quality | 68/100 | 15% | ESLint passes (0 errors, 6 warnings), Vite production build succeeds, 23/25 `node --test` cases pass, **2 Playwright E2E tests fail** (`tests/browser.test.js`, `tests/pin.test.js`). |
| Performance & Scalability | 55/100 | 10% | 15.6s serverless cold start, 452 kB main JS bundle, 35 `<img>` tags on homepage with eager duplicate gallery images, unbounded `Order.find()` in admin dashboard/exports. |

---

## 2. Classification of Findings

### Confirmed Bugs (High-Impact)
1. **BUG-001 (Critical):** Seeded restaurants on live production (`/api/restaurants`) have `pickupLocation: { lat: null, lng: null }` and no `geo`, causing `checkout.js:65-66` to reject **all** orders for those kitchens with HTTP 409 (`"This kitchen has not set its pickup entrance yet"`).
2. **BUG-002 (Critical):** Geographic mismatch between `seed.js:287-314` (Bengaluru coordinates/city) and `LocationPicker.jsx:19-21` / `services/delivery.js:67-69` (hardcoded Tamil Nadu bounding box `8.0..13.6, 76.1..80.4`).
3. **BUG-003 (High):** Guest Cart button is hidden in `Navbar.jsx:213` (`{user && (<button ... Cart ... />)}`), trapping guests who click `+ Add` on dish cards with no way to open the Cart drawer even though guest checkout is supported by `POST /api/orders`.
4. **BUG-004 (High):** Direct URL navigation (`/admin`, `/delivery`, `/restaurant`, `/nonexistent`) all render the customer storefront (`vercel.json` rewrites all paths to `/index.html`, and `App.jsx` has no URL router despite `react-router-dom` being in `package.json`).
5. **BUG-005 (High):** Serverless Socket.IO mismatch — `api/index.js` never initializes `createServer()` / `services/realtime.js`, yet `useDeliveryEvents.js:8` attempts `io(undefined, { transports: ['websocket'] })` on Vercel.
6. **BUG-006 (High):** Two automated E2E tests fail: `tests/browser.test.js:76` (`#checkout-form input[name=houseNumber]` timeout) and `tests/pin.test.js:42` (`Select on Map` button timeout).
7. **BUG-007 (Medium):** 15.6-second serverless cold start on `/api/health` because `server.js:110-115` runs `init()` on 6 models and `seedDatabase()` (6 sequential DB queries) on every cold start.
8. **BUG-008 (Medium):** On mobile (`390×844`), `Navbar.jsx` hides navigation links and dish search with no hamburger/drawer fallback, and the floating WhatsApp button overlaps the hero food image.
9. **BUG-009 (Medium):** Mass assignment in `dishRoutes.js:55,65` and `adminRoutes.js:383,392` (`Model.create(req.body)` / `findByIdAndUpdate(id, req.body)`).
10. **BUG-010 (Low):** 6 ESLint `no-unused-vars` warnings in `DeliveryDashboard.jsx:72` and `RestaurantDashboard.jsx:4,21,95`.

### Potential Risks
- **RISK-001:** Gmail SMTP (`smtp.gmail.com`) from Vercel serverless IPs is prone to IP reputation blocks and auth rejections; transactional email API/SMTP (Resend, Brevo, SendGrid) is safer.
- **RISK-002:** Unbounded `Order.find()` in `adminRoutes.js:22,87,201,235,284,327` and `adminRoutes.js:327` loading all orders into memory will hit Vercel serverless memory/timeout limits as order volume grows.
- **RISK-003:** `api/index.js` does not expose `Socket.IO`; real-time updates on Vercel rely entirely on client-side polling intervals (5s–20s), and if `VITE_SOCKET_URL` is unset, WebSocket connection errors occur in the browser.
- **RISK-004:** `npm audit --omit=dev` shows 2 Critical (`mongodb` driver via `mongoose`), 1 High (`xlsx` prototype pollution/ReDoS with no upstream fix), and 2 Moderate (`uuid` via `gaxios`) vulnerabilities.

### Passed Tests & Verified Checks
- `npm run lint`: 0 errors (6 warnings).
- `npm run build`: Vite production build succeeded in 14.63s (`dist/` generated).
- `tests/delivery.test.js`: All 14 delivery dispatch, 30 km geospatial radius, atomic accept, pickup/delivery OTP, and payout tests **PASSED**.
- `tests/security.test.js`: All 6 security, RBAC, COD idempotency, CSRF, backup/restore, Razorpay signature, and refund reconciliation tests **PASSED**.
- `tests/rider-gps.test.js`: Rider GPS recovery and one-click Go online **PASSED**.
- Live production HTTP probes: `/api/health` (200), `/api/dishes` (200), `/api/restaurants` (200), `/api/auth/session` (200), `/api/admin/dashboard` unauthenticated (401).
- Live viewport layout: 0 horizontal overflow (`scrollWidth === innerWidth`) at 1440px, 1280px, 768px, and 390px.

### Failed Tests
- `tests/browser.test.js:8` (`Responsive rider site, GPS, routes, reconnection and handoff`) — failed at line 76 (`TimeoutError` waiting for `#checkout-form input[name=houseNumber]`).
- `tests/pin.test.js:6` (`Address picker switches to open maps, auto-fills the final pin and saves the same entrance`) — failed at line 42 (`TimeoutError` waiting for `Select on Map` button).

### Untested Functionality & Tooling Limitations
- **Chrome DevTools MCP:** Unavailable (`DevToolsActivePort` ENOENT); replaced with headless Microsoft Edge via `playwright-core` for live DOM, console, network, and screenshot inspection.
- **Lighthouse CLI:** Not installed/run in this environment; performance metrics were collected via Vite build analysis, live HTTP TTFB timing, and Playwright `performance.getEntriesByType('navigation')`.
- **Live Authenticated Flows (Customer OTP/Razorpay, Rider GPS, Kitchen, Admin):** Not executed against `https://chefnavi.vercel.app/` per strict non-destructive audit rules (no production orders, OTPs, payments, or data modifications). Verified locally via `tests/*.test.js` instead.
- **Google Maps Live Pinning / Routes API:** Not interactively triggered on live site without authenticated/checkout state; Google Maps loader and Valhalla/OpenRoute fallback audited via source code and `tests/pin.test.js`.

### Missing Features (Relative to Production Checklist)
- React Error Boundary (`componentDidCatch` / `ErrorBoundary`) around top-level `App.jsx` and lazy-loaded map/dashboard routes.
- Dedicated URL routing (`/admin`, `/delivery`, `/restaurant`, `404` page) using `react-router-dom`.
- Mobile navigation drawer / search bar on `<768px` viewports.
- External production uptime & error monitoring (e.g., Sentry, Better Stack / UptimeRobot).

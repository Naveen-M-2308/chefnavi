# CHEFNAVI — Performance Optimization Audit Report

**Target:** https://chefnavi.vercel.app/ & Local Production Build (`npm run build`)  
**Tooling Note:** Lighthouse CLI was not run in this environment; measurements below are directly observed from Vite production build output, live HTTP timing probes, and headless Edge Playwright navigation timings.

---

## 1. Observed Metrics

### Vite Production Build (`npm run build`)
| Asset | Raw Size | Gzip Size | Notes |
|---|---:|---:|---|
| `dist/index.html` | 1.20 kB | 0.56 kB | |
| `dist/assets/index-*.js` | **452.29 kB** | **139.44 kB** | Main app bundle (includes Axios, icons, modals, etc.) |
| `dist/assets/maps-*.js` | 149.70 kB | 43.39 kB | Leaflet chunk (properly split via `manualChunks`) |
| `dist/assets/realtime-*.js` | 41.94 kB | 13.11 kB | `socket.io-client` |
| `dist/assets/RouteMap-*.js` | 35.32 kB | 11.58 kB | Lazy-loaded route map |
| `dist/assets/OrderNavigation-*.js` | 17.63 kB | 6.12 kB | Lazy-loaded rider navigation |
| `dist/assets/react-*.js` | 12.35 kB | 4.34 kB | React / ReactDOM |
| `dist/assets/index-*.css` | 37.71 kB | 8.97 kB | Main stylesheet |
| `dist/assets/RouteMap-*.css` | 26.74 kB | 9.48 kB | Route map stylesheet |

### Live HTTP & Browser Timing (`https://chefnavi.vercel.app/`)
- **Cold-start `/api/health`:** **15,654 ms** (critical bottleneck)
- **Warm `/api/dishes`:** 1,844 ms
- **Warm `/api/restaurants`:** 670 ms
- **Warm `/api/auth/session`:** 480 ms
- **Desktop (1440×900) `domContentLoaded`:** ~3.2s–3.8s; `loadEventMs: 0` at 3.5s post-navigation due to 35 external Unsplash images (`images.unsplash.com`, `w=900`).

---

## 2. Performance Bottlenecks Identified

### PERF-001 — 15.6s Serverless Cold Start (`server.js:107-118`)
- `ensureReady()` runs `connectDB()`, `Model.init()` across 6 Mongoose models, and `seedDatabase()` (6 sequential `countDocuments()` / `findOne()` calls) on every cold start before responding to any route, including `/api/health`.
- **Fix:** Skip `seedDatabase()` in `production` (`NODE_ENV === 'production'`), and let Mongoose build indexes via migration/deploy scripts rather than blocking every cold start.

### PERF-002 — Eager & Duplicated External Images (`PopularGallery.jsx`, `seed.js`)
- Homepage renders **35 `<img>` elements**, including `PopularGallery` which duplicates 8 dishes (`[...topDishes, ...topDishes]`, 16 images) **without `loading="lazy"`** and requests `w=900` from `images.unsplash.com`.
- **Fix:** Add `loading="lazy"` and `decoding="async"` to `PopularGallery.jsx` images, request smaller thumbnails (`w=480&q=75`), and set explicit `width`/`height` or `aspect-ratio` to prevent CLS.

### PERF-003 — Unbounded Queries in Admin Dashboard & Exports (`routes/adminRoutes.js`)
- `GET /api/admin/dashboard` (`adminRoutes.js:22`), `/orders` (`87`), `/dispatch` (`144`), `/orders/export/excel` (`201`), `/orders/export/pdf` (`235`), `/payments` (`284`), and `/customers` (`327`) call `Order.find()` with **no limit/pagination** and load every order document into Node memory.
- **Fix:** Use MongoDB aggregation pipelines (`$group`, `$sum`) for `/dashboard`, `/payments`, and `/customers`, and add pagination (`limit`/`skip` or cursor) to `/orders` and exports.

### PERF-004 — Large Main JS Bundle (`452.29 kB`)
- `AdminPanel` (1,146 lines), `DeliveryDashboard`, `RestaurantDashboard`, `AuthModal`, and `PartnerPortalModal` are statically imported in `src/App.jsx:1-18`.
- **Fix:** Lazy-load `AdminPanel`, `RestaurantDashboard`, `DeliveryDashboard`, and `PartnerPortalModal` with `React.lazy()` + `Suspense` so customers never download admin/rider code on initial page load.

### PERF-005 — Unused `socket.io-client` Chunk on Vercel (`41.94 kB`)
- `useDeliveryEvents.js` bundles `socket.io-client` for all users even though Vercel serverless does not host Socket.IO.
- **Fix:** Dynamically import `socket.io-client` only when `VITE_SOCKET_URL` is configured.

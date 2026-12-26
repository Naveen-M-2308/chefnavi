# CHEFNAVI — Phase 35 Performance Optimization Report

**Date:** 2026-12-26  
**Branch:** `perf/production-optimization` (`1a66ff6`)  
**Preview Deployment:** `dpl_FWtQ3bgJvxKDSQ7P4f6ZBd2XKbWe` (`https://chefnavi-o0rs48jqf-naveen-ms-projects-7ce9cbd6.vercel.app`, `READY`)  
**Production (`main` @ `2eda466`):** Unchanged (awaiting approval before merge/deploy)  

---

## 1. Root Causes & Implemented Fixes

1. **Eliminated Eager Third-Party Scripts & Cookies (`index.html`, `AuthModal.jsx`, `CartDrawer.jsx`):**
   - Removed eager `<script>` tags for `accounts.google.com/gsi/client` and `checkout.razorpay.com/v1/checkout.js` from `index.html`.
   - Loaded Google Identity Services only when `AuthModal` opens, and Razorpay Checkout only when the customer initiates Razorpay payment in `CartDrawer`.
   - Converted Google Fonts `<link>` to non-blocking (`media="print" onload="this.media='all'"` + `<noscript>` fallback).
2. **Route & Modal Code Splitting (`src/App.jsx`):**
   - Converted `CartDrawer`, `AuthModal`, `OrdersModal`, `DishModal`, `ProfileModal`, `ContactModal`, `OffersModal`, and `PopularGallery` to `React.lazy()` + `<Suspense fallback={null}>`, removing Leaflet (`maps-*.js`, `149.70 kB`) and modal bundles from the initial `/` load.
3. **LCP, WebP & Image Dimensions (`public/chefnavi-logo.webp`, `src/App.jsx`, `Navbar.jsx`, `Footer.jsx`):**
   - Generated `80x80` `public/chefnavi-logo.webp` (`1,424` bytes vs `230,642` bytes JPEG — `99.4%` reduction).
   - Added explicit `width`/`height`, `decoding="async"`, `fetchPriority="high"` on the hero spread image (`w=720&fm=webp&q=75`), and `loading="lazy"` on below-the-fold images.
4. **Accessibility & Contrast (`src/index.css`, `Navbar.jsx`, `Footer.jsx`, `src/App.jsx`):**
   - Added `aria-label="Sort dishes"` on `select.sort-select`; fixed `Footer.jsx` heading hierarchy (`<h4>` → `<h3>`); added `aria-hidden="true"` on the Cart badge so `aria-label="Cart"` satisfies both `label-content-name-mismatch` and E2E selectors; darkened `--accent` (`#0369a1`) and `.whatsapp-fab` (`#15803d`) for WCAG AA contrast; constrained mobile `.nav-actions` widths at `<= 600px` so Profile and Cart never overlap.
5. **SEO & Caching (`index.html`, `public/robots.txt`, `public/sitemap.xml`, `vercel.json`, `routes/restaurantRoutes.js`, `routes/dishRoutes.js`):**
   - Added `<meta name="description" ... />`, `robots.txt` (disallowing `/admin`, `/restaurant`, `/delivery`, `/api/`), `sitemap.xml`, `X-Robots-Tag: noindex, nofollow` on partner/admin routes, immutable `Cache-Control` on `/assets/*`, and `Cache-Control: public, max-age=60, stale-while-revalidate=300` on public non-sensitive catalog GETs only.

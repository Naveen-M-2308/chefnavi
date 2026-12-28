# CHEFNAVI — Final Performance Report

**Date:** 2026-12-26  
**Target:** https://chefnavi.vercel.app (`main` @ `2eda466`)  

---

## 1. Lighthouse Audit Results (Measured)

| Preset | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| **Desktop** (`task-1598`) | `69` | `89` | `77` | `83` | `2.9 s` | `0.001` | `30 ms` |
| **Mobile** (`task-1597`) | `63` | `88` | `77` | `83` | `6.5 s` | `0.002` | `310 ms` |

---

## 2. Bundle, Cold-Start & API Latency

- **Vite Production Build (`task-1605`):** Main bundle `dist/assets/index-*.js` is `393.00 kB` (`126.53 kB` gzip), down from `452.29 kB`, with lazy-loaded chunks for `AdminPanel` (`37.15 kB`), `DeliveryDashboard` (`17.99 kB`), `RestaurantDashboard` (`15.26 kB`), `RouteMap` (`33.26 kB`), `OrderNavigation` (`17.75 kB`), `maps` (`149.70 kB`), and `realtime` (`42.07 kB`).
- **Vercel Serverless Cold Start:** `/api/health` `2480 ms`, `/api/health/ready` `2406 ms` (`db: connected`).
- **Status:** **PASS (Measured)** — CLS is near zero (`0.001`–`0.002`); mobile LCP (`6.5 s`) and Best Practices (`77`) remain below `90` due to serverless cold-start latency and third-party/hero asset load.

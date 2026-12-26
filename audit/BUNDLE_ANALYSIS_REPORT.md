# CHEFNAVI — Phase 35 Bundle Analysis Report

**Date:** 2026-12-26  
**Build Tool:** Vite `6.4.6` (`npm run build`, `3.46s`, `task-1710`)  

---

## 1. Before vs After Bundle Sizes

| Chunk | Before (`main` @ `2eda466`) | After (`perf/production-optimization` @ `1a66ff6`) | Change |
|---|---|---|---|
| `dist/assets/index-*.js` (main entry) | `393.00 kB` (`126.53 kB` gzip) | `354.05 kB` (`115.11 kB` gzip) | **-38.95 kB** (`-11.42 kB` gzip) |
| `dist/assets/index-*.css` | `32.79 kB` (`7.69 kB` gzip) | `28.07 kB` (`6.60 kB` gzip) | **-4.72 kB** (`-1.09 kB` gzip) |
| `public/chefnavi-logo.*` | `230.64 kB` (`chefnavi-logo.jpg`) | `1.42 kB` (`chefnavi-logo.webp`) | **-99.4%** |
| Lazy Modal & Map Chunks (loaded on demand) | `maps` (`149.70 kB`) eagerly pulled via `CartDrawer` | `CartDrawer` (`8.25 kB`), `OrdersModal` (`8.86 kB`), `AuthModal` (`6.30 kB`), `ProfileModal` (`8.04 kB`), `LocationPicker` (`2.85 kB`), `EntranceMap` (`25.41 kB`), `maps` (`149.70 kB`), `PopularGallery` (`1.88 kB`) | Split out of initial `/` load |

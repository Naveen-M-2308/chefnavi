# CHEFNAVI — Rate Limiting Review Report (`REM-004`)

**File:** `middleware/security.js`, `routes/mapRoutes.js`  
**Date:** 2026-12-25  

---

## 1. Existing Rate Limiters
- `apiLimiter` (`middleware/security.js`): 300 requests / 15 min per IP, with isolated key buckets for 5s rider GPS updates (`:rider-gps`) and order tracking (`:order-tracking`).
- `authLimiter` (`middleware/security.js`): 20 requests / 15 min per IP on `/api/auth` (non-GET/logout), `/api/otp`, `/api/orders/:id/otp`, `/api/delivery/register|login`, `/api/restaurants/register`.
- Map limiter (`routes/mapRoutes.js:9`): 40 requests / 1 min per IP.

## 2. Serverless Cross-Instance Enhancement
- Implemented `createStore(prefix, windowMs)` in `middleware/security.js` using native `fetch` against **Upstash Redis REST** (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, server-only env vars).
- When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured in Vercel, `apiLimiter` and `authLimiter` share counters across all serverless instances via `INCR` + `PTTL` / `PEXPIRE` with a 1.5s timeout and fail-open fallback.
- When unset (local development), `createStore` returns `undefined`, preserving `express-rate-limit`'s built-in memory store with zero external dependencies or accounts required.

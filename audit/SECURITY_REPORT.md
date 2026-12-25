# CHEFNAVI — Security Audit Report

**Audit Scope:** OWASP Top 10, Authentication/JWT, Password Hashing, NoSQL Injection, XSS, CSRF, RBAC/IDOR, Rate Limiting, HTTP Security Headers, Secrets & Environment Hygiene, Dependency Vulnerabilities (`npm audit`).  
**Note:** All checks were non-destructive; no credentials, tokens, or customer records are exposed in this report.

---

## 1. Security Strengths Verified
- **Password Hashing:** `bcryptjs` with cost factor `12` (`routes/authRoutes.js:44`, `routes/deliveryRoutes.js:35`, `routes/restaurantRoutes.js:61`), and password length capped at 72 bytes to prevent bcrypt truncation/DoS.
- **JWT & Session Revocation:** `HS256` algorithm pinned (`middleware/auth.js:12,44`), `HttpOnly`, `SameSite=Lax`, `Secure` (in production) `cn_session` cookie (`middleware/auth.js:25`), backed by a server-side `Session` collection (`models/Session.js`) allowing single-session logout and `logout-all` revocation (`routes/authRoutes.js:23-28`).
- **Production Secret Guard:** `middleware/auth.js:5-8` throws at startup in `production` if `JWT_SECRET` or `DELIVERY_OTP_SECRET` is `< 32` characters or identical.
- **CSRF Protection:** State-changing `/api` requests with an `Origin` or `cn_session`/`cn_guest_` cookie require `X-ChefNavi: 1` custom header (`server.js:51-52`), and `CORS_ORIGIN` restricts allowed origins (`server.js:22-30,72`).
- **NoSQL Injection & Sanitization:** `middleware/security.js:8-39` recursively strips `$`-prefixed keys, dotted keys, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) from `req.body`, `req.params`, and `req.query`; `escapeRegex()` is used for search queries; `validateObjectId` guards `:id` params.
- **Rate Limiting:** `apiLimiter` (300 req / 15 min per IP, with separate buckets for 5s rider GPS & order tracking) and `authLimiter` (20 req / 15 min) (`middleware/security.js:53-77`), plus `/api/maps` limiter (40 req / min).
- **Payment & Webhook Integrity:** Razorpay signatures verified via `crypto.timingSafeEqual` (`services/payments.js:17-22`), webhook uses raw body before JSON parser (`server.js:73`), and order totals are computed server-side (`services/checkout.js`).
- **OTP Security:** Login & delivery OTPs are HMAC-SHA256 digested (`services/loginCodes.js`, `services/delivery.js:27-30`) with attempt lockouts (`attempts < 5`).
- **HTTP Security Headers (Vercel):** `vercel.json:6-12` sets `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: geolocation=(self)`, `Referrer-Policy: strict-origin-when-cross-origin`, plus Helmet on Express.
- **Audit Logging:** Security-relevant mutating/rejected requests are recorded in `models/AuditEvent.js` (`server.js:60-70`).

---

## 2. Security Findings & Vulnerabilities

### SEC-001 — Critical/High Production Dependency Vulnerabilities (`npm audit --omit=dev`)
- **Severity:** Critical / High
- **Evidence:** `npm audit --omit=dev` reported **5 vulnerabilities (2 Critical, 1 High, 2 Moderate)**:
  1. `mongodb` (`3.3.3 - 7.9.0-dev` via `mongoose`): Critical — SRV validation redirect, timeout reply leak, OIDC environment confusion (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`).
  2. `xlsx` (`*`): High — Prototype Pollution (`GHSA-4r6h-8v6p-xvw6`) & ReDoS (`GHSA-5pgg-2g8v-p4x9`), **no upstream fix available**.
  3. `uuid` (`<11.1.1` via `gaxios` / `google-auth-library`): Moderate — Buffer bounds check (`GHSA-w5hq-g745-h8pq`).
- **Affected file:** `package.json:25,35` (`mongoose`, `xlsx`, `google-auth-library`), `routes/adminRoutes.js:2,200-229`
- **Recommended solution:**
  - Replace `xlsx` with `exceljs` or safe CSV export (since `xlsx` has no patched release).
  - Upgrade `mongoose` / `mongodb` driver and run `npm audit fix` for `uuid`/`gaxios`, then re-run full test suite.

### SEC-002 — Mass Assignment in Dish & Admin CRUD Endpoints
- **Severity:** Medium
- **Affected file and line number:** `routes/dishRoutes.js:55,65`, `routes/adminRoutes.js:383,392`
- **Description:** `req.body` is passed directly to `Dish.create(req.body)`, `Dish.findByIdAndUpdate(..., req.body)`, and `Model.create(req.body)` / `Model.findByIdAndUpdate(..., req.body)` in `registerCrud`.
- **Recommended solution:** Whitelist allowed fields per model before `.create()` and `.findByIdAndUpdate()`.

### SEC-003 — Wildcard CORS on Static Frontend Responses
- **Severity:** Low
- **Affected file and line number:** Live Vercel response headers (`Access-Control-Allow-Origin: *` on `/`)
- **Description:** While `/api/*` enforces `ALLOWED_ORIGINS` with `credentials: true`, static HTML responses return `Access-Control-Allow-Origin: *` by default on Vercel.
- **Recommended solution:** Acceptable for public static assets, though restricting or keeping API CORS strict (already done) is most critical.

### SEC-004 — Permissive `customerRoutes.js` Profile & Review Inputs
- **Severity:** Low
- **Affected file and line number:** `routes/customerRoutes.js:17-24,99-111`
- **Description:** `PUT /api/customer/profile` accepts arbitrary `avatar` string without URL/data-URI size/type validation (unlike `deliveryRoutes.js:20-21` `photoValid`); `POST /api/customer/reviews` does not verify that the customer actually placed/received `orderId` before submitting a review.
- **Recommended solution:** Validate `avatar` format/length and verify `Order.exists({ _id: orderId, user: req.user._id, status: 'Delivered' })` when `orderId` is provided.

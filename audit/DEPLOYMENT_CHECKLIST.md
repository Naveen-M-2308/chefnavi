# CHEFNAVI — Deployment Checklist (Staging / Production)

**Do NOT deploy automatically. Complete these steps in order after reviewing all audit reports:**

1. **Git & Branching**
   - Review `git diff` on `fix-production-remediation`.
   - Confirm no `.env`, `deploy.env`, `verceldepoly.env`, or secrets are staged.
   - Merge `fix-production-remediation` into `main` when approved.

2. **Runtime & Environment Variables**
   - Ensure Vercel Node.js runtime is `20.x` or `22.x` (`mongoose@9.13.6` requires `>=20.19.0`).
   - `MONGO_URI`: MongoDB Atlas URI (Atlas Network Access allowing Vercel).
   - `USE_IN_MEMORY_FALLBACK`: `false`
   - `JWT_SECRET` and `DELIVERY_OTP_SECRET`: Distinct random secrets, each `>= 32` characters.
   - `CORS_ORIGIN`: `https://chefnavi.vercel.app` (and staging preview URL).
   - `SMTP_HOST`, `SMTP_PORT` (`465`), `SMTP_USER`, `SMTP_PASS` (or transactional SMTP provider).
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `VITE_RAZORPAY_KEY_ID`.
   - `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
   - Optional shared rate limiting: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.

3. **Database Indexes & Migration**
   - Run `audit/DATABASE_MIGRATION_PLAN.md` (backup → dry-run → `--apply`).

4. **Post-Deploy Smoke Checks**
   - `GET /api/health` → `200 { status: "ok" }`
   - `GET /api/health/ready` → `200 { status: "ready", db: "connected" }`
   - `GET /api/restaurants` → non-null `pickupLocation`
   - Visit `/`, `/admin`, `/delivery`, `/restaurant`, `/404-test` → verify routes & guards
   - Verify guest cart add & CartDrawer open, mobile menu at `390px`, and zero `/socket.io` WebSocket errors in DevTools.

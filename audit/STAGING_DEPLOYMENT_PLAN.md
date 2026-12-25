# CHEFNAVI — Staging Deployment Plan

**Status:** Ready for Staging Deployment upon User Approval (NOT deployed automatically).

---

## 1. Staging Infrastructure & Environment Variables (Vercel Preview)
Configure in **Vercel → Project Settings → Environment Variables (Preview scope)**:
- **Database:** Separate staging MongoDB Atlas cluster (`MONGO_URI=mongodb+srv://...`, `USE_IN_MEMORY_FALLBACK=false`, Atlas Network Access allowing Vercel).
- **Secrets:** Distinct >=32-char `JWT_SECRET` and `DELIVERY_OTP_SECRET`; `ADMIN_MFA_REQUIRED=true`; `ALLOW_LOCAL_SMS_OTP=false`.
- **CORS:** `CORS_ORIGIN=https://<staging-preview-url>.vercel.app`.
- **Razorpay (Test Mode):** `RAZORPAY_KEY_ID=rzp_test_...`, `RAZORPAY_KEY_SECRET=...`, `RAZORPAY_WEBHOOK_SECRET=...`, `ENABLE_LIVE_REFUNDS=false`, `VITE_RAZORPAY_KEY_ID=rzp_test_...`.
- **Google Maps & OAuth:** `VITE_GOOGLE_MAPS_API_KEY` (HTTP referrer restricted to staging & prod domains, Maps JS + Places + Geocoding + Routes APIs enabled), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=https://<staging-preview-url>.vercel.app`, `VITE_GOOGLE_CLIENT_ID`.
- **SMTP:** `SMTP_HOST`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS` (or transactional provider like Resend/Brevo).
- **Rate Limiting (Optional):** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (server-only).

## 2. Staging Database Seeding & Migration
1. Run `MONGO_URI="<staging-uri>" npm run seed` on an empty staging database (creates Coimbatore demo kitchens with valid `pickupLocation` & `geo`, indexes, dishes, and coupons).
2. Or on an existing staging copy, run `audit/DATABASE_MIGRATION_PLAN.md` (backup → dry-run → `--apply`).

## 3. Staging Verification Workflows (Post-Deploy)
1. **Health & Cold Start:** `GET /api/health` (fast liveness) and `GET /api/health/ready` (`200 { status: "ready", db: "connected" }`).
2. **Customer:** Browse, search, guest cart add/open, map pin inside Tamil Nadu, Razorpay test checkout, order tracking & cancellation.
3. **Kitchen (`/restaurant`) & Rider (`/delivery`):** Order accept → Ready for Pickup → Rider 30 km discovery → Pickup OTP → Live navigation → Delivery OTP → Delivered.
4. **Admin (`/admin`):** MFA login, dashboard stats, paginated orders, CSV/PDF export, rider/kitchen approvals.
5. **Performance:** Run Lighthouse (Performance, Accessibility, Best Practices, SEO) and measure real Vercel cold-start TTFB.

## 4. Rollback Procedure
- **App Rollback:** In Vercel Dashboard → Deployments, promote the previous known-good deployment (**Instant Rollback**).
- **Database Rollback:** Restore from the pre-migration encrypted backup using `scripts/backup.js` to a recovery DB and point `MONGO_URI` if needed.

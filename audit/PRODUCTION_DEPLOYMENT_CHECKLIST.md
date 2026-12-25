# CHEFNAVI — Production Deployment Checklist (Phase 23)

**Do NOT execute until explicit user approval is granted.**

1. **Pre-Deployment Database & Backup**
   - [ ] Run encrypted backup (`npm run backup`) against Production `chefnavi` DB.
   - [ ] Verify backup restore (`npm run restore:test`) on an isolated DB.
   - [ ] Run `node scripts/migrate-delivery.js` (dry-run), review counts, then run `--apply`.
   - [ ] Confirm real restaurant `CN-8901` (`chefsarathi`) sets its real pickup entrance in **Restaurant Profile** before accepting orders.

2. **Vercel Production Environment Verification**
   - [ ] Confirm all 23 Production env vars are present and scoped to `Production` (`USE_IN_MEMORY_FALLBACK=false`, `ADMIN_MFA_REQUIRED=true`, `ALLOW_LOCAL_SMS_OTP=false`, `ENABLE_LIVE_REFUNDS=false`, `CORS_ORIGIN=https://chefnavi.vercel.app`).
   - [ ] Confirm Razorpay Production keys (`rzp_test_` or `rzp_live_` per intended mode) and `RAZORPAY_WEBHOOK_SECRET` match Razorpay Dashboard.
   - [ ] Confirm Google Maps API key HTTP referrer allows `https://chefnavi.vercel.app/*` and Google OAuth Authorized JavaScript Origins includes `https://chefnavi.vercel.app`.

3. **Git Merge & Production Deploy**
   - [ ] Merge `fix-production-remediation` (`e50965e`) into `main` (never force-push).
   - [ ] Push `main` to `origin` and monitor Vercel Production build (`Node 24.x` via `engines`).

4. **Post-Deployment Smoke Verification**
   - [ ] `GET https://chefnavi.vercel.app/api/health` → `200 { status: "ok" }`
   - [ ] `GET https://chefnavi.vercel.app/api/health/ready` → `200 { status: "ready", db: "connected" }`
   - [ ] `GET https://chefnavi.vercel.app/api/restaurants` → non-null `pickupLocation` for demo kitchens
   - [ ] Test Razorpay webhook delivery in Production (`POST https://chefnavi.vercel.app/api/razorpay/webhook` → invalid signature returns `402`, valid test event returns `200`)
   - [ ] Verify Google OAuth login & Google Maps pin selection in live browser

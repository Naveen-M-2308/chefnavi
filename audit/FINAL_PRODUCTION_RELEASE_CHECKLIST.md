# CHEFNAVI — Final Production Release Checklist

**Do NOT execute until explicit deployment approval is granted.**

1. **Pre-Cutover Confirmation (Owner)**
   - [ ] Confirm no unresolved orders, pending captures, or refund obligations remain from the previous deployment (check Razorpay Dashboard).
   - [ ] Confirm Production Razorpay mode (`rzp_test_...` vs `rzp_live_...`) and webhook secret in Vercel **Production** Environment Variables.

2. **Update Vercel Production `MONGO_URI` ONLY**
   - [ ] In **Vercel Dashboard → `chefnavi` → Settings → Environment Variables**, edit **Production** `MONGO_URI` to point to `chefnavi_production` (`chefnavi_production_user`).
   - [ ] Verify **Preview** `MONGO_URI` (`chefnavi_staging`) and all 23 Preview variables remain untouched.
   - [ ] Verify Production flags: `USE_IN_MEMORY_FALLBACK=false`, `ADMIN_MFA_REQUIRED=true`, `ALLOW_LOCAL_SMS_OTP=false`, `ENABLE_LIVE_REFUNDS=false`, `CORS_ORIGIN=https://chefnavi.vercel.app`.

3. **Merge & Deploy Production**
   - [ ] Merge `fix-production-remediation` (`b942683`) into `main` and push `origin/main`.
   - [ ] Monitor Vercel Production deployment (`Node 24.x`).

4. **Post-Deploy Verification & Onboarding**
   - [ ] `GET https://chefnavi.vercel.app/api/health` → `200 { status: "ok", db: "connected" }`
   - [ ] `GET https://chefnavi.vercel.app/api/health/ready` → `200 { status: "ready", db: "connected" }`
   - [ ] Sign in at `/admin` with bootstrapped admin + email MFA (`ADMIN_MFA_REQUIRED=true`).
   - [ ] Onboard first real restaurant via `/restaurant` → approve in `/admin` → restaurant owner sets real pickup entrance coordinates in **Restaurant Profile** → add menu items & categories.
   - [ ] Verify Google OAuth login, Google Maps pin selection, and Razorpay webhook delivery (`invalid` → `402`, `valid` → `200`).

# CHEFNAVI — Staging Environment Report (Phase 19)

**Status:** **PAUSED AT EXTERNAL DASHBOARD CONFIGURATION** (No secrets exposed; no paid services created automatically.)

---

## 1. Required Vercel Preview Environment Variables (Names Only)
Set **Scope = Preview** (never Production) in **Vercel → Project Settings → Environment Variables**:

| Variable Name | Staging Requirement |
|---|---|
| `MONGO_URI` | Separate **staging** MongoDB Atlas URI (`mongodb+srv://.../<staging-db>`), restricted staging DB user |
| `USE_IN_MEMORY_FALLBACK` | `false` |
| `JWT_SECRET` | Fresh random >=32-char string (distinct from production & `DELIVERY_OTP_SECRET`) |
| `DELIVERY_OTP_SECRET` | Fresh random >=32-char string (distinct from `JWT_SECRET`) |
| `CORS_ORIGIN` | Exact Vercel Preview origin (`https://<preview-url>.vercel.app`) |
| `ADMIN_MFA_REQUIRED` | `true` |
| `ALLOW_LOCAL_SMS_OTP` | `false` |
| `RAZORPAY_KEY_ID` | Razorpay **Test Mode** key (`rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | Razorpay **Test Mode** secret |
| `RAZORPAY_WEBHOOK_SECRET` | Dedicated staging webhook secret |
| `ENABLE_LIVE_REFUNDS` | `false` |
| `VITE_RAZORPAY_KEY_ID` | Same `rzp_test_...` public key |
| `VITE_GOOGLE_MAPS_API_KEY` | HTTP-referrer restricted key (`https://<preview-url>.vercel.app/*`) with Maps JS, Places, Geocoding, Routes APIs enabled |
| `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` | OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth Client Secret |
| `GOOGLE_REDIRECT_URI` | `https://<preview-url>.vercel.app` (also add to Google Cloud Console Authorized Origins & Redirect URIs) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Staging SMTP / transactional test credentials (`465` SSL) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | *(Optional, server-only)* Upstash Redis REST for cross-instance rate limiting |

## 2. Dashboard Steps Required From User
1. Create a separate **staging** database/cluster in MongoDB Atlas with a dedicated least-privilege DB user and Atlas Network Access allowing Vercel.
2. Add the **Preview**-scoped environment variables listed above in Vercel Dashboard.
3. Add the Vercel Preview URL to Google Cloud Console (OAuth Authorized Origins/Redirects & Maps API Key HTTP Referrers).

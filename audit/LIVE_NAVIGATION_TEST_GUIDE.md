# CHEFNAVI — Live Mobile GPS & Navigation Test Guide

**Production URL:** https://chefnavi.vercel.app  
*(Perform after onboarding your first genuine restaurant and delivery partner per `LIVE_ONBOARDING_GUIDE.md`.)*

---

## 1. Customer Map & Location Check
1. Open **https://chefnavi.vercel.app/** on a mobile or desktop browser, open Cart / Checkout → **Select on Map**.
2. Click **Use Current Location** and verify real GPS pin accuracy, Tamil Nadu address autofill, and dragging/repositioning the marker.

## 2. Rider Physical GPS & In-App Navigation Check
1. Open **https://chefnavi.vercel.app/delivery** on a physical smartphone, sign in as your approved rider, grant **Location** permission, and tap **Go Online**.
2. Verify live GPS accuracy (`<= 500 m`) updates without leaving the ChefNavi site.
3. Accept a test order (`COD` or Razorpay Test Mode), tap **Start Pickup Navigation**, and confirm:
   - Road polyline, turn-by-turn steps, remaining distance, and ETA render **inside ChefNavi** (no external Google Maps redirect).
   - Moving off-route triggers automatic route recalculation.
   - Confirm **Pickup OTP**, navigate to customer, verify **Delivery OTP**, and confirm live tracking stops after `Delivered`.

## 3. Google Cloud Console Key Restriction Check
- In **Google Cloud Console → APIs & Services → Credentials**, confirm `VITE_GOOGLE_MAPS_API_KEY` is restricted to HTTP referrers `https://chefnavi.vercel.app/*` and only the required Maps APIs.

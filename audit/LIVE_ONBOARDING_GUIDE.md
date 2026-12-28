# CHEFNAVI — Live Production Onboarding Guide (First Genuine Restaurant & Rider)

**Production URL:** https://chefnavi.vercel.app  
**Keep Razorpay in Test Mode** (`ENABLE_LIVE_REFUNDS=false`) until public launch is separately approved.

---

## Part A — Onboard Your First Genuine Restaurant
1. **Register:** Open **https://chefnavi.vercel.app/restaurant**, click **Register (Email OTP)**, fill in real **Owner Name**, **Restaurant Name**, **City (Tamil Nadu)**, **6-digit Tamil Nadu PIN Code** (starts with `6`), **FSSAI License No.**, **Address**, **10-digit Indian Phone**, **Email** (click **Send OTP** → **Verify OTP**), and **Password**, then click **Create Partner Account**.
2. **Admin Approve:** Open **https://chefnavi.vercel.app/admin**, sign in + complete the 6-digit **Admin MFA OTP** from your email, go to **Restaurants** (or **Pending Partner Approvals**), review details, and click **Approve**.
3. **Set Pickup GPS & Hours:** Sign in at **https://chefnavi.vercel.app/restaurant**, open **Restaurant Profile**, click **Pin Restaurant Location**, place the pin at your exact kitchen pickup entrance, verify **Open Hours** and **Accepting Orders (Open)**, and click **Save Profile**.
4. **Add Menu Items:** Open **Menu & Food Items**, add real dishes with **Name**, **Category**, **Price (₹)**, **Description**, **Veg/Available**, and a valid HTTPS **Image URL** (keep URL-based images until permanent cloud storage is configured).
5. **Verify Storefront:** Open **https://chefnavi.vercel.app/** and confirm the restaurant and in-stock dishes appear.

---

## Part B — Onboard Your First Genuine Delivery Partner
1. **Register:** Open **https://chefnavi.vercel.app/delivery**, click **Register (Email OTP)**, fill in **Rider Name**, **Vehicle Type**, **Vehicle No.**, **Zone**, **Driving Licence Number**, **Profile Photo**, **Phone**, **Email** (**Send OTP** → **Verify OTP**), and **Password**, then submit.
2. **Admin Approve:** In **https://chefnavi.vercel.app/admin**, approve the pending delivery partner.
3. **Go Online & Verify GPS:** Sign in at **https://chefnavi.vercel.app/delivery** on a mobile device, grant **Location / GPS permission**, and tap **Go Online** to confirm live GPS updates and 30 km order discovery readiness.

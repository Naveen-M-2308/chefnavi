# CHEFNAVI — Commercial Launch & Owner Verification Checklist

**Production URL:** https://chefnavi.vercel.app  
**Current Mode:** Razorpay Test Mode (`ENABLE_LIVE_REFUNDS=false`)  

---

## 1. Mandatory Pre-Launch Blockers (Must Complete Before Public Launch)
- [ ] **Replace Placeholder Legal Links & Sample FSSAI in `src/components/Footer.jsx`:**
  - Replace `https://example.com/terms` (Terms & Conditions), `https://example.com/privacy` (Privacy Policy), and add explicit Cancellation & Refund policy + real Customer Support contact details.
  - Replace sample `FSSAI Lic. No. 11224334000918` with your genuine registered FSSAI license number.
- [ ] **Onboard First Genuine Restaurant:** Register at `/restaurant` (Email OTP + 6-digit Tamil Nadu PIN) → Approve at `/admin` (Admin MFA) → Set exact pickup pin on map & open hours → Add genuine dishes with HTTPS image URLs.
- [ ] **Onboard First Genuine Delivery Partner:** Register at `/delivery` → Approve at `/admin` → Grant GPS & tap **Go Online** on a physical smartphone.
- [ ] **Physical Smartphone GPS & Navigation Test:** Complete 1 controlled **COD** order end-to-end (Customer → Restaurant → Rider Pickup OTP → In-app Navigation → Delivery OTP → Delivered).
- [ ] **Live Razorpay Test Mode & Webhook Verification:** Complete 1 controlled **Razorpay Test Mode** order and verify `POST https://chefnavi.vercel.app/api/razorpay/webhook` succeeds in Razorpay Dashboard.
- [ ] **Optional Permanent Image Storage:** Configure free-tier Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) in Vercel if binary uploads are desired instead of URL-based images.
- [ ] **Separate Live Payment Approval:** Only after all steps above pass, obtain separate approval to switch Razorpay to Live Mode and update `VITE_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.

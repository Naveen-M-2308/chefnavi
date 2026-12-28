# CHEFNAVI — First Real Restaurant Owner Onboarding Guide

**Production URL:** https://chefnavi.vercel.app  
**Keep Razorpay in Test Mode** (`ENABLE_LIVE_REFUNDS=false`) until public launch is separately approved.

---

## Step 1 — Register Your Real Restaurant
1. Open **https://chefnavi.vercel.app/restaurant** (or click **Partner Portal → Restaurant** on the homepage) and switch to **Register**.
2. Enter your real **Owner Name**, **Restaurant Name**, **Email**, **Phone**, **Password** (8–72 chars), **Address**, **City** (Tamil Nadu), and optional **FSSAI Number** (do not use fake license numbers).
3. Click **Send Email OTP**, enter the 6-digit code from your inbox, click **Verify**, and submit **Register**.
   - You will see: *"Account created! Waiting for Admin approval..."*

## Step 2 — Approve the Restaurant in Admin Panel
1. Open **https://chefnavi.vercel.app/admin**, sign in with your administrator credentials, and complete the 6-digit **Admin MFA OTP** from your inbox.
2. Open **Pending Partners**, inspect the submitted restaurant details, and click **Approve**.

## Step 3 — Configure Exact Pickup Location & Operating Hours
1. Return to **https://chefnavi.vercel.app/restaurant** and sign in with your restaurant owner email and password.
2. Open the **Restaurant Profile** tab.
3. Use **Select on Map** (`LocationPicker`) to place the pin at your exact kitchen pickup entrance in Tamil Nadu, confirm **Operating Hours** and **Open** toggle, and click **Save**.
   - This saves valid GeoJSON `[longitude, latitude]` coordinates required for 30 km rider dispatch.

## Step 4 — Add Genuine Menu Items
1. Open the **Menu & Food Items** tab.
2. Add your real dishes with **Name**, **Category**, **Price (₹)**, **Description**, **Veg / Non-Veg**, **In Stock**, and a valid **Image URL**.

## Step 5 — Verify Customer Storefront Visibility
1. Open **https://chefnavi.vercel.app/** in a customer browser tab.
2. Confirm your restaurant and in-stock dishes appear, prices and images render correctly, and out-of-stock / closed states behave as expected.

# CHEFNAVI — Phase 29 Restaurant Onboarding & Management Report

**Date:** 2026-12-26  
**Production URL:** https://chefnavi.vercel.app (`main` @ `9958a8b`, `dpl_Dkwi7cUvJeU3GwKRDpHDDguWmj45`)  
**Staging Preview Tested:** `https://chefnavi-ah7f72xvc-naveen-ms-projects-7ce9cbd6.vercel.app` (`chefnavi_staging`)  

---

## 1. Functional & Integration Verification Matrix

| Area / Check | Verification Evidence | Status |
|---|---|---|
| Restaurant Registration (`POST /api/restaurants/register`) | Enforces required fields (`ownerName`, `email`, `password`, `restaurantName`, `address`, `phone`), email OTP `verificationId`, bcrypt `12`-round hash, duplicate email `409`, `role: 'restaurant'`, `partnerApproved: false`, `isApproved: false` (`task-1198`: `201`) | **PASS** |
| Pending Restaurant Login & Public Listing Block | Pending restaurant login rejected (`403`), hidden from `GET /api/restaurants` (`task-1198`) | **PASS** |
| Admin Approval Workflow (`GET /api/admin/pending-partners`, `PATCH /api/admin/partners/:userId/approve`) | Sets `partnerApproved: true` & `Restaurant.isApproved: true`; owner login succeeds (`200`) after approval (`task-1198`, `28/28` suite) | **PASS** |
| Pickup Location & GeoJSON `[lng, lat]` (`PUT /api/restaurants/me/profile`) | Rejects invalid coords (`400`), persists valid Coimbatore `[76.9558, 11.0168]` GeoJSON Point with `2dsphere` index (`task-1198`) | **PASS** |
| Tamil Nadu Location Restriction & No Bengaluru Default | `LocationPicker.jsx` restricts service area to Tamil Nadu; `models/Restaurant.js` defaults `pickupLocation` to `null` | **PASS** |
| Menu CRUD (`POST/PUT/DELETE /api/restaurants/me/dishes`) | Add (`201`), edit (`200`), negative price rejected (`400`), `inStock` & `isVeg` supported (`task-1198`) | **PASS** |
| Storefront Visibility & Open/Closed Toggle | Approved restaurant + in-stock dish visible at `GET /api/restaurants/:id`; `isOpen: false` persisted (`task-1198`); `services/checkout.js` blocks `isOpen === false` (`409`) and `inStock === false` | **PASS** |
| Delivery Partner 30 km Dispatch Readiness | `28/28` regression suite (`task-1205`) verifies 5/15/30 km sorted, 30.1 km excluded, pickup OTPs, and route compatibility | **PASS** |
| Restaurant Logout & Session Revocation | `POST /api/auth/logout` revokes session; subsequent `GET /api/restaurants/me/dashboard` returns `401` (`task-1198`) | **PASS** |
| Regression & Security Suite (`lint`, `build`, `audit`, `npm test`) | `lint` `0` err/warn, `build` `7.55s` (`task-1204`), `audit` `0` vulns, `npm test` `28/28` pass (`task-1205`) | **PASS** |
| Multipart Binary Image Upload (Logo/Cover/Dish), Rejection Reason Storage, PIN Code & Duplicate Phone Check | URL-based image fields only; `DELETE /api/admin/partners/:id/reject` archives (`isActive: false`) without storing a rejection reason; no `pinCode` or unique `phone` check in `Restaurant` schema | **NOT IMPLEMENTED** |
| Production Real Restaurant Onboarding | `chefnavi_production` intentionally has `0` restaurants; awaiting owner onboarding | **BLOCKED** |

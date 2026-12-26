# CHEFNAVI — Database Security Audit Report

**Date:** 2026-12-26  
**Branch:** `security/database-data-protection`  
**Audited Production Database:** `chefnavi_production` (Read-Only Aggregate Inspection; 0 writes)

---

## 1. Read-Only `chefnavi_production` Collection Audit

| Collection | Record Count | Findings |
|---|---|---|
| `users` | `2` (`admin: 1`, `customer: 1`) | `1` bcryptjs hash (12 rounds), `1` Google OAuth user without local password, `0` plaintext passwords, `2` plaintext email, `2` plaintext name, `0` encrypted PII (`piiEncrypted: 0`) |
| `auditevents` | `27` | Security & admin audit trail active |
| `dispatchsettings` | `1` | Delivery radius & dispatch configuration |
| `sessions` | `3` | Active/historical session records |
| All other 13 collections (`addresses`, `carts`, `categories`, `checkoutattempts`, `coupons`, `deliveryoffers`, `deliverypartners`, `dishes`, `orders`, `otpverifications`, `payments`, `restaurants`, `reviews`) | `0` | Empty fresh production database |

---

## 2. Source-Code Security Findings & Remediations

1. **Password Hash Projection (`models/User.js`):**
   - *Finding:* `passwordHash` lacked `select: false`.
   - *Remediation:* Added `select: false` to `User.passwordHash`, `User.resetTokenHash`, `User.resetTokenExpiresAt`, `Session.refreshTokenHash`, and `OTPVerification.otp`. Login queries explicitly `.select('+passwordHash')`.
2. **Personal Data Encryption (`services/crypto.js`, `models/User.js`):**
   - *Finding:* `name`, `email`, `phone`, and `address` were stored in plaintext in `users`.
   - *Remediation:* Implemented AES-256-GCM field-level encryption with unique 12-byte IVs and keyed HMAC-SHA256 blind indexes (`emailHash`, `phoneHash`).
3. **Refresh Token Rotation & Password Reset (`models/Session.js`, `routes/authRoutes.js`):**
   - *Finding:* No refresh token rotation or password reset endpoints existed.
   - *Remediation:* Added hashed refresh token storage (`Session.refreshTokenHash`), `/api/auth/refresh` rotation with reuse rejection, `/api/auth/forgot-password`, `/api/auth/reset-password`, and `/api/auth/change-password` with full session revocation.
4. **Admin PII Masking (`routes/adminRoutes.js`):**
   - *Finding:* `/api/admin/customers` returned unmasked customer email/phone by default.
   - *Remediation:* Masked `email` and `phone` by default (`piiMasked: true`) and recorded `AuditEvent` (`customers_pii`) when `?reveal=1` is requested.

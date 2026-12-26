# CHEFNAVI — Secure Account Provisioning Report

**Date:** 2026-12-26  
**Branch:** `security/database-data-protection`  
**Script:** `scripts/seedSecureAccounts.js`  
**Production Database Status:** Untouched (pending explicit owner approval and temporary `SEED_*_PASSWORD` env vars)

---

## 1. Provisioned Account Targets (Redacted)

| Role | Redacted Email | Password Env Source | Linked Partner Record | Initial Rotation Flag |
|---|---|---|---|---|
| `admin` | `na**********@gmail.com` | `SEED_ADMIN_PASSWORD` | N/A (MFA preserved) | `mustRotatePassword: true` |
| `restaurant` | `na**********@gmail.com` | `SEED_RESTAURANT_PASSWORD` | Approved `Restaurant` record | `mustRotatePassword: true` |
| `delivery` | `sa*********@gmail.com` | `SEED_DELIVERY_PASSWORD` | Approved `DeliveryPartner` record | `mustRotatePassword: true` |

---

## 2. Security Controls Implemented

- **No Hardcoded Secrets:** Passwords are read strictly from temporary backend-only environment variables (`SEED_ADMIN_PASSWORD`, `SEED_RESTAURANT_PASSWORD`, `SEED_DELIVERY_PASSWORD`) and validated (`8–72` UTF-8 bytes, never `VITE_`-prefixed).
- **Bcrypt Work Factor 12:** `hashPassword` uses `bcryptjs` (`12` rounds, unique 128-bit salts, explicit 72-byte limit, double-hashing prevention).
- **Idempotency & Conflict Safety:** Existing accounts with matching roles preserve their `_id`, linked `Restaurant`/`DeliveryPartner` records, and existing valid `passwordHash` without silent password resets; mismatched roles are flagged as `role-conflict`.
- **Dry-Run Default & Production Guard:** Runs in `--dry-run` mode by default; writing to Production MongoDB Atlas requires both `--apply` and `--confirm-production`.
- **Initial Credential Rotation:** `User.mustRotatePassword` is set to `true` on seeded accounts and cleared upon `/api/auth/change-password` or `/api/auth/reset-password`.

---

## 3. Isolated Test Database Verification (`tests/seed-accounts.test.js`)

| Verification Check | Result |
|---|---|
| Dry-run makes 0 database writes | **PASS** |
| Apply provisions 3 accounts with unique 12-round bcrypt salts | **PASS** |
| Re-run preserves existing accounts & passwords without duplication | **PASS** |
| Valid password logins (`admin`, `restaurant`, `delivery`) & invalid password rejection (`401`) | **PASS** |
| `passwordHash` excluded from all API responses | **PASS** |
| Cross-role dashboard isolation (`403` on unauthorized portals; `200` on authorized portals) | **PASS** |

---

## 4. Owner Execution Instructions (After Explicit Approval)

1. Set temporary `MONGODB_URI` (or `MONGO_URI`), `SEED_ADMIN_PASSWORD`, `SEED_RESTAURANT_PASSWORD`, and `SEED_DELIVERY_PASSWORD` in your local shell (never commit or expose).
2. Preview without writes: `node scripts/seedSecureAccounts.js`
3. Apply to Production only when approved: `node scripts/seedSecureAccounts.js --apply --confirm-production`
4. Clear the temporary `SEED_*_PASSWORD` environment variables immediately after provisioning, and rotate initial passwords on first sign-in.

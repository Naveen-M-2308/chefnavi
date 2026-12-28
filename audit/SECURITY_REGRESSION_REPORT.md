# CHEFNAVI — Security Regression Report

**Date:** 2026-12-26  
**Branch:** `security/database-data-protection`  
**New Security Suite:** `tests/data-protection.test.js` (`7` subtests passed, `0` failed)

---

## 1. Verified Security Controls (`tests/data-protection.test.js`)

| Test Case | Result |
|---|---|
| `bcrypt` 12 rounds, unique salts, 72-byte limit & double-hash prevention | **PASS** |
| AES-256-GCM unique 12-byte IVs, ciphertext/tag tampering rejection & double-encryption prevention | **PASS** |
| Keyed HMAC-SHA256 blind indexes (`emailHash`, `phoneHash`), encrypted DB storage & Google OAuth compatibility | **PASS** |
| API response redaction (`passwordHash` omitted), admin PII masking by default & `AuditEvent` logging on `?reveal=1` | **PASS** |
| Refresh token rotation (`/api/auth/refresh`), replay rejection & session revocation on `/api/auth/change-password` | **PASS** |
| Migration dry-run, apply, idempotency & rollback | **PASS** |

---

## 2. Remaining Security & Operational Actions

1. Configure `DATA_ENCRYPTION_KEY`, `DATA_LOOKUP_HMAC_KEY`, and `DATA_ENCRYPTION_KEY_VERSION=1` in Vercel Preview and Production before encrypting live user records.
2. Run the approved migration (`scripts/migrate-encryption.js --apply`) on `chefnavi_production` only after backup verification and owner approval.

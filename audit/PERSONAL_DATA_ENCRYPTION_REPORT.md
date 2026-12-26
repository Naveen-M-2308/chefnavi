# CHEFNAVI — Personal Data Encryption & Blind Index Report

**Date:** 2026-12-26  
**Cipher:** Node.js built-in `crypto` `aes-256-gcm` (zero paid dependencies)

---

## 1. Field-Level Encryption Format

- **Format:** `enc:v<keyVersion>:<ivBase64>:<authTagBase64>:<ciphertextBase64>`
- **IV:** Cryptographically random `12`-byte (`crypto.randomBytes(12)`) IV generated per encryption call.
- **Authentication Tag:** `16`-byte GCM tag verified on every `decryptField` call; any ciphertext or tag tampering throws immediately.
- **Double-Encryption Prevention:** `isEncrypted(value)` short-circuits `encryptField` so already-encrypted values are never re-encrypted.
- **Protected User Fields:** `name`, `email`, `phone`, `address` (encrypted when `DATA_ENCRYPTION_KEY` is configured or in `NODE_ENV=test`, and decrypted in memory via Mongoose `init`/`save` hooks and `toSafeJSON()`).
- **Preserved Operational Fields:** GeoJSON `[longitude, latitude]` coordinates, geospatial indexes, and 30 km rider dispatch queries remain unencrypted and fully functional.

---

## 2. Keyed HMAC-SHA256 Blind Indexes

- **Algorithm:** `crypto.createHmac('sha256', DATA_LOOKUP_HMAC_KEY).update('<namespace>:<normalized>')` (not unsalted SHA-256).
- **Normalization:**
  - `email`: `trim().toLowerCase()`
  - `phone`: normalized E.164 (`+91` for 10-digit Indian mobile numbers)
- **Indexes:** Partial unique indexes on `User.emailHash` and `{ phoneHash, role }` (`role: 'restaurant'`) preserve duplicate-account prevention even when `email` and `phone` are encrypted with random IVs.

---

## 3. Environment Variables & Key Rotation

Required backend-only secrets (never `VITE_`-prefixed, never stored in MongoDB, never committed to Git):
- `DATA_ENCRYPTION_KEY`: 32-byte hex (64 chars) or base64 key.
- `DATA_LOOKUP_HMAC_KEY`: Separate 32-byte hex or base64 HMAC key.
- `DATA_ENCRYPTION_KEY_VERSION`: Key version integer (`1` default).

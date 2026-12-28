# CHEFNAVI — Encrypted PII Database Migration Plan

**Date:** 2026-12-26  
**Utility:** `scripts/migrate-encryption.js`

---

## 1. Migration Modes

- **Dry Run (default):** `node scripts/migrate-encryption.js` — reads `users` and prints aggregate counts only (`totalUsers`, `alreadyEncrypted`, `pendingEncryption`, `validBcryptPasswords`, `googleOAuthWithoutPassword`, `plaintextPasswordIncidents`, `conflicts`). Performs zero writes.
- **Apply:** `node scripts/migrate-encryption.js --apply` — requires `DATA_ENCRYPTION_KEY`, encrypts unencrypted `name`, `email`, `phone`, `address`, populates `emailHash`/`phoneHash`, verifies round-trip decryption before writing, skips already-encrypted records (idempotent), and preserves user `_id`s and Google OAuth accounts.
- **Rollback:** `node scripts/migrate-encryption.js --rollback` — decrypts encrypted fields back to plaintext using the authorized `DATA_ENCRYPTION_KEY` and sets `piiEncrypted: false`.

---

## 2. Production Cutover Prerequisites (Pending Owner Approval)

1. Generate and store independent `DATA_ENCRYPTION_KEY`, `DATA_LOOKUP_HMAC_KEY`, and `DATA_ENCRYPTION_KEY_VERSION=1` in Vercel Production & Preview environment variables (backed up securely offline).
2. Take a verified MongoDB Atlas snapshot/backup (`npm run backup`) of `chefnavi_production`.
3. Run `node scripts/migrate-encryption.js` (dry-run) against `chefnavi_production` and confirm `conflicts: 0` and `plaintextPasswordIncidents: 0`.
4. Obtain explicit owner approval before running `--apply` on `chefnavi_production`.

# CHEFNAVI — Password Hashing Security Report

**Date:** 2026-12-26  
**Library:** `bcryptjs` (Node.js)  
**Work Factor:** `12` (`BCRYPT_ROUNDS = 12`)

---

## 1. Password Controls Implemented (`services/crypto.js`)

- **Cost Factor & Salting:** `bcrypt.genSalt(12)` + `bcrypt.hash` generates a unique 128-bit salt per password.
- **72-Byte UTF-8 Limit Guard:** `hashPassword` and `verifyPassword` explicitly reject passwords exceeding `72` UTF-8 bytes (`Buffer.byteLength(password, 'utf8') > 72`), preventing silent bcrypt truncation.
- **Double-Hashing Prevention:** `hashPassword` rejects inputs already matching `/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/`.
- **Defense in Depth:** `User.passwordHash` has `select: false`, and `User.toSafeJSON()` never includes `passwordHash`.
- **Google OAuth Safety:** Accounts without local passwords (`passwordHash: ''`) return `false` in `comparePassword`.
- **Session Revocation:** Password change (`/api/auth/change-password`) and password reset (`/api/auth/reset-password`) delete all `Session` records and disconnect active sockets for the user.
- **Production Audit Status:** `0` plaintext passwords found in `chefnavi_production`; the existing administrator account uses a valid 12-round bcrypt hash.

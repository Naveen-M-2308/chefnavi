# CHEFNAVI — Phase 27.1 Admin MFA Email Delivery Fix Report

**Date:** 2026-12-26  
**Branch:** `fix/admin-mfa-email-delivery` (`8bd0567`)  
**Preview Deployment:** `dpl_24sXpubERoPQ73E5JjteWqyirpjq` (`https://chefnavi-jcd7ze38r-naveen-ms-projects-7ce9cbd6.vercel.app`, `READY`)  
**Production URL (unchanged):** `https://chefnavi.vercel.app` (`main` @ `964dee6`)  

---

## 1. Root Cause Investigation

1. **Error Origin:** `services/adminLogin.js` (`secondFactor`) returned `503 {"message":"Could not send the administrator code."}` when `mail.sendMail(...)` threw inside an empty `catch {}` block (no error logging).
2. **Password Validation & Admin Email:**
   - Calling `POST https://chefnavi.vercel.app/api/auth/login` with the Production admin credentials returned `503` (not `401`), confirming password validation succeeded before email delivery failed.
   - `chefnavi_production.users` admin email verified: `hasEmail: true`, `length: 22`, `domain: "gmail.com"`, `trimmedSame: true`.
3. **SMTP Configuration & Transport Bugs:**
   - Both Production and Preview have `SMTP_HOST="smtp.gmail.com"`, `SMTP_PORT="465"`, `SMTP_USER` (sensitive), and `SMTP_PASS` (sensitive).
   - Local `.env` `nodemailer.verify()` on port `465` (`secure: true`) succeeded (`PORT_465_VERIFY: OK`), confirming the Gmail App Password in `.env` is valid.
   - `services/adminLogin.js` had three defects:
     1. Did not trim whitespace or accidental surrounding quotes from `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
     2. Passed `requireTLS: true` even when `port === 465` (`secure: true`).
     3. Lacked `connectionTimeout`, `greetingTimeout`, and `socketTimeout`, and swallowed the `catch` error without logging `err.code` / `err.responseCode`.
   - **Note on Production `SMTP_PASS` / `SMTP_USER`:** Production `SMTP_USER`/`SMTP_PASS` (`updatedAt: 1798217284601`) were configured separately from Preview (`1798216150827`). Preview succeeded (`202 {"adminCodeRequired":true}`) after this fix; if Production still returns `503` after deploying this fix, the new safe `[admin-mfa] mail send failed:` log will show the exact SMTP error code (`EAUTH` / `535` if Production's `SMTP_PASS` needs to be re-entered).

---

## 2. Implemented Changes (`fix/admin-mfa-email-delivery`)

- **`services/adminLogin.js`:**
  - Added `cleanEnv()` to trim whitespace and strip accidental surrounding quotes from `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`.
  - Set `secure: port === 465` and `requireTLS: port !== 465`.
  - Added bounded timeouts (`connectionTimeout: 10000`, `greetingTimeout: 10000`, `socketTimeout: 15000`).
  - Added safe error logging (`code`, `responseCode`, `command`, `message`) without exposing credentials, OTPs, or email addresses.
  - Preserved `ADMIN_MFA_REQUIRED`, 5-minute OTP expiration, 5-attempt limit, single-use validation, and OTP deletion + `503` rejection on mail failure.
- **`tests/security.test.js`:**
  - Added regression test verifying: incorrect credentials (`401`), failed email delivery (`503` + OTP deleted + no session), successful delivery (`202 { adminCodeRequired: true }`), invalid OTP (`401`), valid OTP (`200` + `/api/admin/dashboard` `200`), reused OTP (`401`), expired OTP (`401`), and unauthorized `/api/admin/dashboard` rejection (`401` / `403`).

---

## 3. Verification Results

| Check | Result | Evidence |
|---|---|---|
| `npm run lint` | **PASS** (`0` errors, `0` warnings) | `task-1061` |
| `npm run build` | **PASS** (`4.57s`, 195 modules) | `task-1061` |
| `npm audit --omit=dev` | **PASS** (`found 0 vulnerabilities`) | `task-1080` |
| `npm test` | **PASS** (`28/28` passed, `0` failed, `98.39s`) | `task-1080` |
| Preview Admin MFA Email Delivery (`dpl_24sXpubERoPQ73E5JjteWqyirpjq`) | **PASS** (`202 {"adminCodeRequired":true}`) | `task-1076` |

---

## 4. Next Steps (Awaiting Owner Approval)

1. Approve merging `fix/admin-mfa-email-delivery` into `main` and redeploying Production (`https://chefnavi.vercel.app`).
2. If Production still returns `503` after deployment, check `npx vercel logs https://chefnavi.vercel.app` for `[admin-mfa] mail send failed:` — if `EAUTH` (`535`), re-enter `SMTP_USER` and a fresh Gmail App Password (Google Account → Security → 2-Step Verification → App passwords) in Vercel Production Environment Variables.

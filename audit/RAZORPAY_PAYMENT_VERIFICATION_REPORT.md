# CHEFNAVI — Phase 33 Razorpay Payment Verification Report

**Date:** 2026-12-26  
**Payment Mode:** Razorpay Test Mode (`ENABLE_LIVE_REFUNDS=false`)  

---

## 1. Razorpay Test Mode Verification Matrix

| Check | Evidence | Status |
|---|---|---|
| Server-Side Amount & Currency Calculation (`services/payments.js`) | Computed server-side from DB dish prices & delivery fee (`INR`, paise); `expectedTotal` mismatch rejected (`409`, `task-1563` & `29/29` suite) | **PASS** |
| Payment Signature Verification & Invalid Signature Rejection (`POST /api/verify-payment`) | `rzpBadSig: 402` (`task-1576`), HMAC-SHA256 verification & capture tested in `tests/security.test.js` (`29/29` suite) | **PASS** |
| Webhook Raw-Body Signature Verification & Replay Idempotency (`POST /api/razorpay/webhook`) | Production rejects missing/invalid signature (`402`); valid signature & duplicate event idempotency verified in `tests/security.test.js` (`29/29` suite) | **PASS (Simulated/Suite)** |
| Local `phase33-staging-e2e.mjs` Live Razorpay API Call | Returned `500` locally (`rzpTestOrderStatus: 500`) because local `.env` lacks `RAZORPAY_WEBHOOK_SECRET`/live API mock | **BLOCKED (Local Env)** |
| External Razorpay-Originated Test Webhook Delivery in Production | Requires live Test Mode checkout after first genuine restaurant & rider onboarding | **BLOCKED (Pending Onboarding)** |

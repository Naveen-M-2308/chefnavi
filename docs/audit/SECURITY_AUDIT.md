# Security and payment protection review

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Decision

Hold production sign-off. The main risks involve inconsistent protection of stored identity fields, excessive response data, loss of rate-limit state and unverified service credentials. The review found no evidence of a breach. It cannot establish that a breach has never occurred. No authenticated production sessions, unsolicited email, payment, attack or destructive operation was attempted.

## Control review

| Boundary | Observation and evidence | What remains |
| --- | --- | --- |
| Customer | Registration and login check types, password limits, normalized identity, password hash and intended portal. Google and phone sign-in have role restrictions. See `routes/authRoutes.js:81–136,149–229`. | Provider consent, account recovery and real email delivery are unknown. Missing UI is CN-FE-004. |
| Restaurant | Approval and linked kitchen checks protect the kitchen actions. A rejected applicant can use the restricted onboarding path. Fixture tests covered rejection, menu ownership and attempted reassignment between synthetic kitchens. See `middleware/auth.js:18–25,38–43` and `routes/restaurantRoutes.js:273–350`. | Confirm complete isolation for uploads, order details, pickup codes, history and disabled restaurants in preview. |
| Delivery | A separate sign-in path and active rider binding precede assignment and updates. Scoped order queries, state, OTP and COD guards were exercised on fixtures. See `routes/deliveryRoutes.js:46–57,121–160,206–299`. | No paired operator in database B. Real role provisioning and live GPS privacy remain unverified. |
| Admin | `routes/adminRoutes.js:15` requires both server authentication and admin role. `services/adminLogin.js:10–31` requires email MFA in production with a five-minute record and a five-attempt guard. Missing mail settings block issuance. | Fixture MFA failures, expiry and reuse covered. Real delivery, least privilege by job function, archive policy and admin session operations need confirmation. |
| Passwords | `services/crypto.js`, `models/User.js:77–96`, `routes/authRoutes.js:85–95,234–305` implement bcrypt, 72-byte maximum, change/reset and revocation. Selected tests verified cost 12, unique salts and double-hash prevention. B had three bcrypt-formatted hashes in aggregate. | No password or hash was exported or tested against a live account. Validate legacy sign-in and recovery after key changes. |
| Tokens | `middleware/auth.js:7–26,31–69` requires separate production secrets, pins HS256 and checks a live session, current role, account and partner status. Session and access lifetimes at issue are eight hours for admin and seven days for other users. Browser cookies are HttpOnly, SameSite Lax and Secure in production. API clients may receive tokens directly. | Sequential rotation and revocation passed in isolation. Concurrent renewal behavior is uncertain, CN-SEC-006. Check session expiry after renewal and safe logout across devices. |
| Object access | Owner/guest tracking, order-specific proof, assigned rider, kitchen scope, admin role and selected whitelists are in source. See `services/delivery.js:32–57`, `services/orderResponse.js:6–13`, `routes/adminRoutes.js:139–193,416–435`. | Selected access tests passed. No comprehensive proof for every object, listing or export. Preserve ownership checks when correcting the guest map contract. |
| Browser writes | `server.js:23–81` uses HTTPS enforcement in production, credentialed origin filtering, a custom write header for browser requests and explicit middleware ordering. Cookies and CSRF behavior have synthetic coverage. | Confirm proxy and origin allowlist per environment. Webhook proof has a different trust model. |
| Inputs and output | `middleware/security.js:8–51` removes operator, dotted and prototype keys, strips selected script patterns and supplies ID and search helpers. React text rendering provides escaping. JSON body limit is 512 kB. Production removes a top-level error field and has a generic error boundary at `server.js:118–122`. | Input filtering alone cannot establish safe rendering. Review contexts for links, exports, provider errors and HTML. Verify schema and allowed fields per route. No confirmed injection or script execution was observed. |
| Transport and headers | Sample SPA and API responses carried HSTS, frame, MIME, referrer and permissions headers. The sampled API had CSP. No CSP header appeared on the sampled SPA. | Evaluate report-only CSP in preview against checkout, maps, identity and image sources before enforcement. |
| Abuse controls | `middleware/security.js:107–131` specifies 20 auth requests and 300 general requests per 15 minutes with 450 for GPS or tracking buckets. Some paths also apply the auth limiter individually. | Verify the effective limit, client IP handling and shared-store outage behavior in isolation. |
| Uploads | `services/imageUpload.js:4–41,61–103` limits one image to 5 MB, permits JPEG/PNG/WebP, inspects file signatures and signs cloud operations server-side. Restaurant upload and menu workflows have substitute service tests. | Verify provider permissions, ownership, cleanup, decoded dimensions, billing and errors in a separate account. |
| Location | Scoped routes, stale-point rejection and limited trail retention reduce unnecessary exposure. See `routes/orderRoutes.js:39–50` and `services/telemetry.js:15–73`. | Review third-party disclosure, customer consent, device sharing, retention and actual index enforcement. Do not place private routes in logs or test reports. |

## Findings, with certainty

| Finding | Evidence classification | Implication | Recommended next step |
| --- | --- | --- | --- |
| CN-SEC-001 · P1 | Local and B confirmed, production unknown | Plaintext identity storage or inconsistent indexed lookup. Historical encrypted records need their original key. | Validate keys at startup, retain old material and plan a verified versioned migration before rollout. Test across restarts. |
| CN-SEC-002 · P1 | Confirmed code path, impact conditional | New values may be stored in the clear or become inconsistent with lookup indexes even when keys are configured. | Use one normalization and protected write service. Test edits, clearing and lookup after restart using synthetic records. |
| CN-SEC-003 · P1 | Confirmed behavior in code, production store unknown | Login and API protections can weaken on outages or many instances. | Use a bounded local fallback plus monitoring and explicit sensitive-route outage policy. Test a simulated outage. |
| CN-PAY-001 · P1 | Local configuration confirmed, live blocked | Taking real payments without a verified callback and refund path is unsafe. | Keep live collection gated. Verify signed test capture, retry and full refund reconciliation on preview first. |
| CN-SEC-004 · P2 | Confirmed admin-only scope | Authorized personnel receive unnecessary personal or handoff fields. | Return role-purpose DTOs. Mask lists and require logged, bounded reveal for sensitive details. |
| CN-SEC-005 · P2 | Disclosure known, abuse unknown | Unintended usage or billing exposure if unrestricted. | Check usage and restrictions, stage replacement if still active and retire the shared key. |
| CN-SEC-006 · P2 | Potential race, not reproduced | Simultaneous legitimate refreshes can give inconsistent session state. | Use atomic rotation, expiry alignment and a concurrency regression in isolated tests. |

The profile update finding is a verified difference between document saves and query updates. Whether a specific live record has been affected remains unknown. See [Mongoose middleware types](https://mongoosejs.com/docs/middleware.html) and the [read-only database findings](DATABASE_AUDIT.md). Additional release risks include startup seeding, physical deletions and incomplete multi-record updates in CN-DB-003 and CN-BE-002–003. These are counted once in the [register](COMPLETE_ISSUE_REGISTER.md).

## Payment controls and limits

1. `services/checkout.js:10–73` reloads prices, availability, quantity, restaurant, coupon rules, delivery and total server-side. Attempts retain the order draft and pin. The customer cannot set the authoritative paid amount.
2. `services/payments.js:17–21,86–121,134–157` checks signatures, gateway order linkage, capture status, INR, amount and refund state. Attempts bind to identity and input. `server.js:78` preserves the raw webhook body with a 256 kB limit. `routes/razorpayRoutes.js:27–40` handles signed gateway events.
3. `services/refunds.js:5–45` checks cancellation, payment reference and full refund amount. Live automatic refunds require explicit enablement. Pending, processed and failed outcomes are separate. COD requires confirmation after the delivery OTP. The rider balance update is a separate consistency concern.
4. Fixture evidence covers parallel COD retries, edited details, price changes, forged client payment state rejection in the existing suite, a signed mock notification, original pin binding and out-of-order refund states. No actual money, dashboard setting, webhook delivery or settlement was tested.
5. Keep collection gated until M08 and M17. Reconcile the test ledger, callbacks, repeated events, lost responses, full refund and rider credit with a separate test account. Rehearse failure between order completion and balance update before real settlements.

## Credentials, dependencies and exposure

The five non-template environment inputs reviewed are ignored. Only the environment template was found among tracked environment files in the local history review. A scoped pattern review of the 43 local commits covered selected Maps, MongoDB connection, private key and GitHub credential patterns. The connection example in `audit/PRODUCTION_DB_ACCESS_GUIDE.md` used placeholders. No high-confidence committed live credential was identified by this limited check. This does not cover all token formats, external repositories, deleted remote refs, provider logs, attachments or old deployment artifacts.

A previously shared Maps browser credential needs owner review. Verify its project and usage, restrict browser origins and APIs, stage a replacement if still active and revoke the old credential after validating the replacement. Never publish server secrets through browser build variables. Protect historical data keys before any rotation. See [Google Maps key security](https://developers.google.com/maps/api-security-best-practices) and [OWASP secrets management](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).

The production dependency advisory check returned zero known advisories. The separate outdated check reported 21 packages. Neither result proves runtime safety. Development tooling, full-provider configuration, infrastructure IAM, recovery, native phone permissions and residual data in prior builds require additional assurance. See [manual actions M03–M14](MANUAL_ACTIONS_REQUIRED.md).

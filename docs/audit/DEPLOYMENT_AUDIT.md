# GitHub, Vercel and public deployment review

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Production incident CN-DEP-001

[CHEFNAVI](https://chefnavi.vercel.app/) was reachable, but the public catalog was empty. Fresh mobile-width and desktop-width sessions each saw zero dish cards, a zero-length dish response and the empty-filter message on initial load. The first direct dish check timed out. A later direct GET of [dishes](https://chefnavi.vercel.app/api/dishes) returned HTTP 200, **0 dishes** in 6,030 ms. The repeat [restaurants](https://chefnavi.vercel.app/api/restaurants) GET returned HTTP 200, **0 restaurants** in 1,163 ms. Both later responses reported a Vercel cache MISS. Neither condition is sufficient to identify the underlying database.

The normal new-customer purchase path stopped at browsing. No public order, login or administrative write was performed. No evidence confirms record deletion, an outage of Atlas, a particular deployment mistake or the safety of reseeding.

### First anonymous sample

| Path | HTTP | ms | Response or failure | Cache policy |
| --- | --- | --- | --- | --- |
| / | 200 | 834 | HTML application shell | public, max-age=0, must-revalidate |
| /api/health | 200 | 1638 | ok / disconnected | no-store |
| /api/health/ready | 200 | 2726 | ready / connected | no-store |
| /api/dishes | — | — | TimeoutError | — |
| /api/restaurants | 200 | 4307 | empty restaurant list | public, max-age=60 |
| /delivery | 200 | 11133 | HTML application shell | public, max-age=0, must-revalidate |
| /robots.txt | 200 | 1913 | text/plain | public, max-age=0, must-revalidate |
| /sitemap.xml | 200 | 4564 | application/xml | public, max-age=0, must-revalidate |

The initial direct dish budget was approximately 13.5 s. See [timings](PERFORMANCE_BASELINE.md) for browser samples and the limits of comparisons. DNS resolution succeeded for the default host. HTTPS served the site. The SPA loaded `assets/index-BqEIgjiO.js`. The local build generated `assets/index-D2-SSYI1.js`. Different build inputs, environment or code can produce this result. No authenticated deployment metadata was available to identify the public commit. A separate external page reader could not retrieve the page. Direct HTTPS and Chrome observations above were successful.

[Process health](https://chefnavi.vercel.app/api/health) reported ok with a disconnected database. [Readiness](https://chefnavi.vercel.app/api/health/ready) reported ready and connected. The first endpoint intentionally bypasses initialization at `api/index.js:5–8`. These requests may also reach different function instances. Readiness establishes connectivity at that moment. It says nothing about the intended database, restaurant approvals, stock, account links or orderability.

## Triage without writes

1. **Identify the exact release** in the Vercel project and team. Confirm the deployment commit, production branch and environment scope. Verify the server URI's target privately with the Atlas owner, keeping credentials out of chat.
2. **Compare aggregate counts** for that target. Check in-stock dishes, approved restaurants, open status, usable pickup coordinates, owner and rider links. Compare public JSON to those counts with cache timestamps. The local dish list uses stock and optional filters. The restaurant list uses approval and application status. See `routes/dishRoutes.js:8–37`, `routes/restaurantRoutes.js:35–41`.
3. **Resolve the mismatch**. If live inventory exists, compare the deployed query, filters, environment, response and cache. If the selected database is intentionally empty, obtain an owner-approved menu and verified operators. If a wrong release or target is confirmed, choose the compatible known-good configuration and rehearse it in preview. None of these cases is established yet.
4. **Require a tested recovery point** before changing persistent data. Reconfirm inventory publicly after an approved release. Use a preview for checkout, handoff, GPS, OTP, cash and refund testing. Avoid automatic seeds as a catalog fix.

## Source control

- GitHub HTTPS origin is configured. Read-only remote head enumeration succeeded with seven references. This may be available without elevated rights. No reliable proof of the active writer, rulesets, protected branches or organization rights. The GitHub CLI was unavailable on PATH. No `.github/workflows` directory was found. External CI and automatic deployments are unknown.
- Local HEAD was `5ec1a2d`, dated 2026-12-26. The active branch was even with its cached upstream and 11 ahead, zero behind cached `origin/main`. Local history contains 43 reachable commits across the checked references. No fetch, checkout, stage, commit, push or branch change was performed.
- Before these reports there were 193 tracked files, 18 existing tracked file changes, 43 untracked files and zero staged changes. The 14 audit documents are new output. The local build used a new ignored directory. Preserve all existing changes until ownership is clear.

| Local branch | Short HEAD |
| --- | --- |
| feature/pin-delivery-location | fd574ec |
| feature/restaurant-onboarding-completion | 2eda466 |
| fix-production-remediation | 964dee6 |
| fix/admin-mfa-email-delivery | 9958a8b |
| main | 1d82746 |
| perf/production-optimization | 1d82746 |
| security/database-data-protection (current) | 5ec1a2d |
| upgrade-mongoose-9 | 40b10d5 |

**Existing modified paths** — `middleware/security.js`, `models/DeliveryPartner.js`, `models/Order.js`, `package.json`, `routes/adminRoutes.js`, `routes/deliveryRoutes.js`, `routes/mapRoutes.js`, `routes/orderRoutes.js`, `routes/restaurantRoutes.js`, `scripts/mobile-test.js`, `services/checkout.js`, `services/geocoding.js`, `services/realtime.js`, `src/components/DispatchPanel.jsx`, `src/components/OrdersModal.jsx`, `src/components/RestaurantDashboard.jsx`, `src/navigation/useRiderLocation.js`, `tests/browser.test.js`.

Untracked dependencies include `models/Breadcrumb.js`, `services/telemetry.js`, `src/tracking/Trip.jsx`, `src/tracking/trip.css`, `src/tracking/useWakeLock.js` and `tests/tracking.test.js`, alongside the practice desk and earlier reports. Copying only tracked differences could omit required imports. See CN-DEP-002. Reproduce the intended release from a reviewed branch in an isolated build before publication.

## Deployment architecture and access

| Layer | Finding |
| --- | --- |
| Project link | Local `.vercel/project.json` links the project. Cached Vercel CLI 69.10.0 is outside PATH. Local credential expiry had passed and a read-only project metadata request returned HTTP 403. No refresh or login performed. |
| Runtime | Node 24.x declared. Vite React/Tailwind output uses npm run build and dist. The separate local diagnostic build succeeded. The deployed Node version and dashboard overrides are unverified. |
| Routing | `vercel.json:24–27` rewrites API requests to `api/index.js`, then serves the SPA for other paths. The /delivery GET returned the same HTML shell and noindex header. The primary build does not publish the SQLite desk as the order backend. |
| Headers | Static policies for HTTPS, frames, MIME, geolocation and referrer were observed. API response had a CSP. Sample SPA had no CSP header. Role routes have noindex directives. Public robots and sitemap both returned 200. |
| Serverless | `api/index.js:3–15` invokes the app after readiness and returns a generic initialization error on failure. `server.js:129–144` shares a ready promise. Production skips the explicit development seeding block. Confirm actual deployment environment privately. |
| Realtime | The adapter never calls the Socket.IO listening initializer. `src/useDeliveryEvents.js:12–85` selects sockets locally or for a configured socket host, otherwise visible-window polling at 12 s plus online and visibility events. Failed module import has fallback. Failed connection after import does not start the same polling mechanism. See CN-BE-006. |
| Preview and operations | Preview URL, access rules, deployment logs, control-plane environment values, alias promotion history and compatible rollback are UNKNOWN. No custom domain was supplied. |

## Release gates

Use [M01–M06 and M17](MANUAL_ACTIONS_REQUIRED.md) to verify roles, target, backup and isolated preview. Review the [Vercel scope guide](https://vercel.com/docs/environment-variables/managing-environment-variables) before publishing a build with browser variables. Select a previous immutable deployment, confirm access and compare schema and key compatibility before exercising [application rollback](https://vercel.com/docs/instant-rollback). Database rollback needs a separate plan. No redeployment, alias change, connection update, provider setup or rollback occurred.

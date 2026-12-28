# Project discovery and reproducible baseline

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Snapshot

The project is one private npm package, CHEFNAVI 1.0.0. The primary product is a React browser client and a Node service sharing one repository. The SQLite practice desk and field-test harness have independent entry points. A successful simulated trip does not prove that public ordering is available.

- **125 source files** were read and inventoried, totaling 20,141 lines. Scope includes JS, JSX, CommonJS, CSS, HTML and the Windows launcher in tracked or nonignored working files. Source scanning included imports, registrations and interactions, with targeted manual tracing. It does not imply each line or click ran.
- 193 tracked files including the environment template, 18 tracked edits, 43 untracked files and zero staged edits before these reports. All edits predate this audit. Branch `security/database-data-protection`, local HEAD `5ec1a2d`, commit date 2026-12-26. See [release details](DEPLOYMENT_AUDIT.md).
- 102 prior Markdown documents catalogued. Generated bundles, dependency sources, ignored data, credentials and this dossier are outside the source count. A recursive directory census also counted generated and ignored content. No existing source, environment assignment or persistent database record was changed by this phase.
- Runtime language is JavaScript with CommonJS on Node and ES modules/JSX on the client, CSS, HTML, JSON configuration, SQLite SQL and batch scripting. No TypeScript source was found. React Router provides browser history. App state is hooks, local storage and Axios. Backend layers are Express, Mongoose, Socket.IO, middleware and domain services.

## Repository tree before audit reports

Counts include files under each root recursively at census time. Build and cache counts change during diagnostics. Generated content is excluded from the detailed source ledger.

| Root | Files | Responsibility |
| --- | --- | --- |
| .git | 371 | Git data |
| .vercel | 2 | Local project link |
| api | 1 | Serverless function |
| audit | 97 | Historical phase documents |
| build | 214 | Local diagnostic and practice outputs |
| config | 1 | Connection policy |
| dist | 40 | Existing application build |
| live | 7 | Practice HTML, React, SQLite, build and browser test |
| middleware | 2 | Session and request controls |
| models | 18 | Mongoose models and GeoPoint helper |
| node_modules | 34706 | Installed packages |
| output | 1 | Earlier output |
| public | 4 | Logos, robots and sitemap |
| qa | 6 | Historical diagnostics |
| reports | 3 | Older generated HTML/CSV |
| root | 20 | Launcher, environment files, Vite, package, seed, server, docs and deployment config |
| routes | 10 | HTTP modules |
| scripts | 8 | Operational and mobile harnesses |
| services | 14 | Business logic |
| src | 42 | Browser client including components, navigation, tracking and utils |
| tests | 11 | Fixture and test suites |

Root non-secret entries include `.gitignore`, `DELIVERY_NAVIGATION.md`, `DELIVERY_REPORT.md`, `LIVE_TRACKING.md`, `SECURITY_AND_MAPS.md`, `eslint.config.js`, `index.html`, `package-lock.json`, `package.json`, `seed.js`, `server.js`, `start-chefnavi.bat`, `vercel.json`, `vite.config.js` and the ignored environment inputs inventoried by key in [manual actions](MANUAL_ACTIONS_REQUIRED.md). Public assets are `public/chefnavi-logo.jpg`, `public/chefnavi-logo.webp`, `public/robots.txt`, `public/sitemap.xml`.

## Installed stack

Versions come from the installed tree. “Wanted” follows the present semver range. 21 outdated entries are informational. Production advisory scan found zero known advisories at the time of the check. No dependency changes were performed.

| Dependency | Scope | Declared | Installed | Wanted if listed | Latest if listed | Static imports in audited source |
| --- | --- | --- | --- | --- | --- | --- |
| @tailwindcss/vite | dev | ^4.3.5 | 4.3.5 | — | — | 1 |
| @turf/circle | runtime | ^7.5.1 | 7.5.1 | — | — | 1 |
| @turf/helpers | runtime | ^7.5.1 | 7.5.1 | — | — | 1 |
| @vitejs/plugin-react | dev | ^4.3.4 | 4.7.0 | 4.7.0 | 6.4.0 | 1 |
| axios | runtime | ^1.22.0 | 1.22.0 | 1.23.0 | 1.23.0 | 1 |
| bcryptjs | runtime | ^2.4.3 | 2.4.3 | 2.4.3 | 3.0.3 | 6 |
| concurrently | dev | ^9.1.2 | 9.2.5 | 9.2.5 | 10.1.0 | 0 |
| cors | runtime | ^2.8.5 | 2.8.6 | — | — | 1 |
| dotenv | runtime | ^16.4.7 | 16.6.1 | 16.6.1 | 18.0.10 | 5 |
| eslint | dev | ^9.39.5 | 9.39.5 | 9.39.5 | 10.17.0 | 0 |
| eslint-plugin-react | dev | ^7.37.5 | 7.37.5 | — | — | 1 |
| express | runtime | ^4.21.2 | 4.22.3 | 4.22.3 | 5.3.0 | 14 |
| express-rate-limit | runtime | ^7.5.0 | 7.5.1 | 7.5.1 | 8.7.6 | 4 |
| firebase | runtime | ^13.5.0 | 13.5.0 | 13.5.1 | 13.5.1 | 0 |
| framer-motion | runtime | ^15.0.1 | 15.0.1 | 15.0.3 | 15.0.3 | 0 |
| globals | dev | ^16.5.0 | 16.5.0 | 16.5.0 | 17.15.1 | 1 |
| google-auth-library | runtime | ^9.15.1 | 9.15.1 | 9.15.1 | 11.4.1 | 1 |
| helmet | runtime | ^8.1.0 | 8.3.0 | 8.3.1 | 9.0.0 | 1 |
| jsonwebtoken | runtime | ^9.0.2 | 9.0.3 | — | — | 2 |
| leaflet | runtime | ^1.9.4 | 1.9.4 | — | — | 4 |
| leaflet-rotate | runtime | ^0.2.8 | 0.2.8 | 0.2.8 | 0.6.2 | 1 |
| maplibre-gl | runtime | ^6.23.1 | 6.23.1 | — | — | 2 |
| mongodb-memory-server | dev | ^10.1.4 | 10.4.3 | 10.4.3 | 12.1.0 | 3 |
| mongoose | runtime | ^9.13.6 | 9.13.6 | — | — | 32 |
| multer | runtime | ^2.5.0 | 2.5.0 | — | — | 1 |
| nodemailer | runtime | ^10.6.4 | 10.6.4 | 10.6.11 | 11.4.0 | 6 |
| pdfkit | runtime | ^0.16.0 | 0.16.0 | 0.16.0 | 0.21.0 | 1 |
| playwright-core | dev | ^1.66.0 | 1.66.0 | 1.66.1 | 1.66.1 | 9 |
| razorpay | runtime | ^2.9.8 | 2.9.8 | 2.9.9 | 2.9.9 | 2 |
| react | runtime | ^19.0.0 | 19.3.1 | — | — | 28 |
| react-dom | runtime | ^19.0.0 | 19.3.1 | — | — | 4 |
| react-icons | runtime | ^5.7.0 | 5.7.0 | — | — | 8 |
| react-router-dom | runtime | ^7.18.7 | 7.18.7 | 7.18.8 | 7.18.8 | 2 |
| socket.io | runtime | ^4.8.4 | 4.8.4 | — | — | 2 |
| socket.io-client | runtime | ^4.8.4 | 4.8.4 | — | — | 3 |
| tailwindcss | dev | ^4.3.5 | 4.3.5 | — | — | 1 |
| vite | dev | ^6.1.0 | 6.4.6 | 6.4.6 | 8.4.6 | 9 |

Zero static imports can mean a tool or dynamic path. Firebase uses a REST path in the OTP module. Installed packages alone do not establish active product features.

## Package entry points

| Script or group | What the command does | Audit decision |
| --- | --- | --- |
| lint, build | ESLint and Vite | Ran lint and a separate local production build |
| dev, start | Watch or run Express, with Vite in development | Avoided the automatic development database seeder |
| test | Runs all primary test files serially | Used the selected files below after isolation review |
| check:maps | Loads a browser key from the local Vite endpoint and calls Google Maps and Geocoding | Left out to avoid starting the default stack or consuming an unverified billable key |
| mobile, test:mobile | Runs or drives the separate temporary field server | Writes a pairing session under the user's local application directory and uses a separate routing service. Dashboard tests used the primary isolated browser fixture instead |
| live, build:live, test:live | Builds or runs the separate SQLite practice setup | Existing practice state and outputs left alone |
| seed, migrate:delivery, backup, restore:test | Operational data and archive jobs | Excluded by the analysis boundary |

## Command ledger

| Action | Result and scope |
| --- | --- |
| git status, branch, remote, log, ls-files, diff and ls-remote | Local baseline above. Read-only remote head listing succeeded. Secret-bearing URLs omitted. |
| node -v and npm -v | v24.15.0 and 12.2.3. Required engine 24.x. |
| npm ls --depth=0 --json | Exit 0. Direct versions above. |
| npm outdated --json | Exit 1 with 21 outdated packages reported. No installation. |
| npm audit --omit=dev --json | Exit 0, 0 known advisories. Development-only risk outside scope. |
| npm run lint | Exit 0. Scope is configured JS/JSX rules in eslint.config.js. No hooks-specific lint rules. |
| npm run build -- --outDir build/phase01-baseline-1227 --emptyOutDir=false | Exit 0, 204 modules, lazy chunk size warning. Used a separate output directory to preserve dist. |
| Selected node:test suites | Exit 0. 36 reported tests passed in 119.75 s. Exclusions are listed below. |
| Public read-only checks | Anonymous browser checks, health probes and Lighthouse. No production form submissions or authenticated actions. |
| Atlas read diagnostics | Only native-driver metadata, counts, bounded aggregates and planner queries. No Mongoose startup, seeding or index synchronization. |
| Explicitly excluded | dev, start, seed, migrate, init, backup/restore, mobile setup, deployment, upgrades, fixes and publication. Existing application code was not changed. |

### Test isolation and coverage

`tests/fixture.js:1–32` prepares a test process and a disposable MongoMemoryServer. The application is imported without the executable startup path. Gateway and email substitutes are in `tests/security.test.js:8–22,56,138,204`. The upload provider is substituted at `tests/restaurant-onboarding.test.js:94–100`. No local Upstash settings were present. External road lookups could use public providers with synthetic route points. Test-only process settings do not alter the user's environment.

```powershell
node --test --test-concurrency=1 --test-skip-pattern='migration copies|Migration dry-run|backups restore|SQLite survives' tests/browser.test.js tests/data-protection.test.js tests/delivery.test.js tests/pin.test.js tests/remediation.test.js tests/restaurant-onboarding.test.js tests/rider-gps.test.js tests/security.test.js tests/tracking.test.js
```

The seed account file was omitted. Named migration, backup/restore and temporary SQLite restart tests were filtered out before execution. Prior practice screenshots and the mobile session harness were left alone. The test runner reports the 36 selected tests, including nested tests. Parent titles can mention excluded cases.

| Passing scope from runner |
| --- |
| Responsive rider site, GPS, routes, reconnection and handoff |
| bcrypt hashes with 12 rounds, unique salts, 72-byte limit and double-hash prevention |
| AES-256-GCM generates unique 12-byte IVs, rejects tampering and prevents double encryption |
| Keyed HMAC blind index supports encrypted email/phone lookup and hides raw PII in MongoDB |
| API responses redact passwordHash, admin masks PII by default and logs reveals |
| Refresh token rotation rejects reuse and password change revokes all sessions |
| Database security, password hashing, AES-256-GCM PII encryption, token rotation and migration |
| approval, dedicated login, offline and role boundaries |
| authenticated incoming offer and reconnect |
| payment, exact coordinates and private address checks |
| coupon minimum, maximum discount and stale total checks before order creation |
| 5, 15 and exactly 30 km sorted, 30.1 km excluded, offers redacted |
| decline and timeout release only that rider’s offer |
| concurrent accepts, active order restored, secrets hidden |
| status guard, pickup code and live delivery |
| OTP lockout, expiry, refresh, cash collection and payout exactly once |
| legacy recovery, ambiguous address, admin settings and customer pin confirmation |
| guest tracking requires the device token and protects the confirmed pin |
| stale GPS blocks discovery, self-accept and admin assignment |
| admin assignment withdraws competing offer, issue resolution, release and adjustments |
| Delivery dispatch and checkout |
| Address picker switches to open maps, auto-fills the final pin and saves the same entrance |
| Guest cart, routing guards, mobile nav, customer security, and CSV export |
| Phase 29.1 restaurant onboarding: phone uniqueness, PIN code, rejection workflow, and image upload |
| Rider GPS recovery, quality checks and one-click Go online |
| kitchens can edit only their menu and cannot move a dish |
| parallel COD retries, edited payload, payment override, guest cookie and tracking |
| browser session, CSRF, login challenge, logout and revocation |
| paid order requires authenticated capture and stays bound to original user, price and pin |
| refund stays pending until full confirmed amount, resists out-of-order events |
| admin and dish CRUD endpoints ignore mass-assigned protected fields |
| admin MFA enforces OTP email delivery, rejects invalid/expired/reused OTP, and blocks failed sends |
| Checkout, permissions, sessions and signed gateway notifications |
| GPS accuracy, velocity, ordering and heading |
| Deduplicate road lookups and preserve precise pins, including on routing failure |
| CHEFNAVI pickup approach, nearby status, and owner-only delivery replay |

## Prior development phases

The earlier files describe Phase 22 end-to-end QA, 23 blocker/safety reviews, 24 database checks, 25–26 rollout, 27 admin email verification, 28 Google OAuth, 29–31 restaurant onboarding, 32 maps, 33 lifecycle, 34 final verification and 35 performance. These are historical claims from other snapshots. Current release identity, public catalog, UI wiring, index parity and recovery remain open. See the issue register and Phase 02 dependencies.

| Existing document | Lines |
| --- | --- |
| DELIVERY_NAVIGATION.md | 48 |
| DELIVERY_REPORT.md | 68 |
| LIVE_TRACKING.md | 48 |
| SECURITY_AND_MAPS.md | 40 |
| audit/API_LATENCY_REPORT.md | 16 |
| audit/BROWSER_STABILITY_REPORT.md | 23 |
| audit/BUG_FIX_REPORT.md | 89 |
| audit/BUG_REPORT.md | 179 |
| audit/BUNDLE_ANALYSIS_REPORT.md | 16 |
| audit/CHEFNAVI_AUDIT_REPORT.md | 69 |
| audit/CLIENT_PIN_LOCATION_REPORT.md | 31 |
| audit/COMMERCIAL_LAUNCH_CHECKLIST.md | 18 |
| audit/COMPLETE_E2E_TEST_REPORT.md | 16 |
| audit/DATABASE_MIGRATION_PLAN.md | 22 |
| audit/DATABASE_SECURITY_AUDIT.md | 35 |
| audit/DELIVERY_PARTNER_VERIFICATION_REPORT.md | 24 |
| audit/DEPENDENCY_UPGRADE_REPORT.md | 32 |
| audit/DEPLOYMENT_CHECKLIST.md | 30 |
| audit/FINAL_PERFORMANCE_REPORT.md | 22 |
| audit/FINAL_PRODUCTION_RELEASE_CHECKLIST.md | 24 |
| audit/FINAL_REGRESSION_REPORT.md | 24 |
| audit/FINAL_RELEASE_CHECKLIST.md | 14 |
| audit/FINAL_RELEASE_READINESS.md | 24 |
| audit/FINAL_RELEASE_STATUS.md | 25 |
| audit/FINAL_SECURITY_AUDIT.md | 23 |
| audit/FIX_IMPLEMENTATION_PLAN.md | 57 |
| audit/FREE_MAP_FINAL_STABILIZATION_REPORT.md | 52 |
| audit/FREE_MAP_MIGRATION_REPORT.md | 50 |
| audit/FREE_MAP_PROVIDER_LIMITS.md | 28 |
| audit/FRESH_PRODUCTION_DB_VERIFICATION.md | 20 |
| audit/FRESH_PRODUCTION_DEPLOYMENT_CHECKLIST.md | 26 |
| audit/FRESH_PRODUCTION_INITIALIZATION_PLAN.md | 24 |
| audit/FRESH_PRODUCTION_INITIALIZATION_REPORT.md | 49 |
| audit/GIT_RELEASE_REPORT.md | 20 |
| audit/GOOGLE_MAPS_ACCURACY_AND_THEME_REPORT.md | 77 |
| audit/GOOGLE_MAPS_API_VERIFICATION_REPORT.md | 104 |
| audit/GPS_TRACKING_VERIFICATION_REPORT.md | 17 |
| audit/LIGHTHOUSE_BEFORE_AFTER.md | 32 |
| audit/LIGHTHOUSE_REPORT.md | 7 |
| audit/LIVE_NAVIGATION_TEST_GUIDE.md | 22 |
| audit/LIVE_ONBOARDING_GUIDE.md | 21 |
| audit/MAPS_API_CONFIGURATION_REPORT.md | 15 |
| audit/MAP_ACCURACY_REPORT.md | 31 |
| audit/MULTER_IMAGE_UPLOAD_REPORT.md | 35 |
| audit/ORDER_SECURITY_REPORT.md | 17 |
| audit/PASSWORD_HASHING_REPORT.md | 18 |
| audit/PERFORMANCE_COMPARISON.md | 34 |
| audit/PERFORMANCE_REPORT.md | 53 |
| audit/PERSONAL_DATA_ENCRYPTION_REPORT.md | 35 |
| audit/PHASE_22_E2E_REPORT.md | 54 |
| audit/PHASE_23_1_BLOCKER_RESOLUTION.md | 42 |
| audit/PHASE_23_FINAL_SAFETY_AUDIT.md | 53 |
| audit/PHASE_24_PRODUCTION_DB_VERIFICATION.md | 32 |
| audit/PHASE_25_PRE_DEPLOYMENT_REPORT.md | 42 |
| audit/PHASE_26_PRODUCTION_DEPLOYMENT_REPORT.md | 24 |
| audit/PHASE_27_1_ADMIN_MFA_FIX_REPORT.md | 56 |
| audit/PHASE_27_2_PRODUCTION_ADMIN_MFA_REPORT.md | 31 |
| audit/PHASE_28_GOOGLE_OAUTH_VERIFICATION.md | 31 |
| audit/PHASE_29_1_RESTAURANT_FEATURE_COMPLETION_REPORT.md | 61 |
| audit/PHASE_29_RESTAURANT_ONBOARDING_REPORT.md | 25 |
| audit/PHASE_30_RESTAURANT_PRODUCTION_REPORT.md | 35 |
| audit/PHASE_31_ONBOARDING_REPORT.md | 32 |
| audit/PHASE_32_MAPS_NAVIGATION_REPORT.md | 19 |
| audit/PHASE_33_ORDER_LIFECYCLE_REPORT.md | 21 |
| audit/PHASE_34_FINAL_VERIFICATION_REPORT.md | 24 |
| audit/PHASE_35_PERFORMANCE_OPTIMIZATION.md | 25 |
| audit/PHASE_35_REGRESSION_REPORT.md | 18 |
| audit/PRODUCTION_CUTOVER_AND_ROLLBACK_PLAN.md | 17 |
| audit/PRODUCTION_DATABASE_DISCOVERY_REPORT.md | 38 |
| audit/PRODUCTION_DB_ACCESS_GUIDE.md | 33 |
| audit/PRODUCTION_DEPLOYMENT_CHECKLIST.md | 26 |
| audit/PRODUCTION_FUNCTIONAL_VERIFICATION_REPORT.md | 19 |
| audit/PRODUCTION_MAINTENANCE_GUIDE.md | 20 |
| audit/PRODUCTION_MIGRATION_DRY_RUN.md | 32 |
| audit/PRODUCTION_MIGRATION_PLAN.md | 26 |
| audit/PRODUCTION_OPERATIONS_GUIDE.md | 36 |
| audit/PRODUCTION_READINESS_REPORT.md | 26 |
| audit/PRODUCTION_ROLLBACK_CHECKLIST.md | 23 |
| audit/PRODUCTION_ROLLBACK_PLAN.md | 21 |
| audit/PRODUCTION_SECURITY_VERIFICATION_REPORT.md | 29 |
| audit/PRODUCTION_SMOKE_TEST_REPORT.md | 33 |
| audit/RATE_LIMITING_REPORT.md | 17 |
| audit/RAZORPAY_PAYMENT_VERIFICATION_REPORT.md | 17 |
| audit/REFUND_VERIFICATION_REPORT.md | 17 |
| audit/REMAINING_ISSUES.md | 16 |
| audit/RESTAURANT_COORDINATE_MIGRATION_PLAN.md | 25 |
| audit/RESTAURANT_OWNER_ONBOARDING_GUIDE.md | 31 |
| audit/RESTAURANT_SECURITY_VERIFICATION_REPORT.md | 22 |
| audit/RETEST_REPORT.md | 30 |
| audit/RIDER_NAVIGATION_VERIFICATION.md | 28 |
| audit/SECURE_ACCOUNT_PROVISIONING_REPORT.md | 49 |
| audit/SECURITY_FIX_REPORT.md | 28 |
| audit/SECURITY_REGRESSION_REPORT.md | 26 |
| audit/SECURITY_REPORT.md | 52 |
| audit/SECURITY_VERIFICATION_REPORT.md | 28 |
| audit/STAGING_DATABASE_REPORT.md | 19 |
| audit/STAGING_DEPLOYMENT_PLAN.md | 31 |
| audit/STAGING_DEPLOYMENT_REPORT.md | 13 |
| audit/STAGING_E2E_REPORT.md | 7 |
| audit/STAGING_ENVIRONMENT_REPORT.md | 35 |
| audit/TEST_RESULTS.md | 80 |
| qa/README.md | 24 |

## Source ledger

Static import closure counts include shared files in each entry graph. A dash generally means tooling, models outside normal imports or a test entry. All literal relative imports in shipped entry graphs resolved. The path prefix in `qa/api-review.cjs` is a concatenated dynamic lookup and requires separate interpretation.

| File | Lines | Reachable from | Relative dependencies |
| --- | --- | --- | --- |
| api/index.js | 16 | Vercel | 1 |
| config/db.js | 49 | Express, Vercel | 0 |
| eslint.config.js | 14 | — | 0 |
| index.html | 28 | — | 0 |
| live/app.jsx | 350 | Practice page | 3 |
| live/browser.test.js | 139 | — | 1 |
| live/build.js | 7 | — | 0 |
| live/database.js | 168 | Practice API | 1 |
| live/index.html | 5 | — | 0 |
| live/server.js | 206 | Practice API | 2 |
| live/styles.css | 49 | Practice page | 0 |
| middleware/auth.js | 124 | Express, Vercel | 4 |
| middleware/security.js | 142 | Express, Vercel | 0 |
| models/Address.js | 21 | Express, Vercel | 1 |
| models/AuditEvent.js | 13 | Express, Vercel | 0 |
| models/Breadcrumb.js | 11 | Express, Vercel | 0 |
| models/Cart.js | 16 | — | 0 |
| models/Category.js | 15 | Express, Vercel | 0 |
| models/CheckoutAttempt.js | 13 | Express, Vercel | 0 |
| models/Coupon.js | 16 | Express, Vercel | 0 |
| models/DeliveryPartner.js | 42 | Express, Vercel | 1 |
| models/Dish.js | 33 | Express, Vercel | 0 |
| models/Dispatch.js | 25 | Express, Vercel | 0 |
| models/GeoPoint.js | 49 | Express, Vercel | 0 |
| models/OTPVerification.js | 22 | Express, Vercel | 0 |
| models/Order.js | 141 | Express, Vercel | 1 |
| models/Payment.js | 16 | — | 0 |
| models/Restaurant.js | 52 | Express, Vercel | 1 |
| models/Review.js | 15 | Express, Vercel | 0 |
| models/Session.js | 12 | Express, Vercel | 0 |
| models/User.js | 165 | Express, Vercel | 1 |
| qa/api-review.cjs | 215 | — | 3 |
| qa/browser-review.cjs | 275 | — | 3 |
| qa/legacy-start.cjs | 73 | — | 2 |
| qa/route-log.cjs | 17 | — | 0 |
| qa/sandbox.cjs | 51 | — | 2 |
| routes/adminRoutes.js | 604 | Express, Vercel | 20 |
| routes/authRoutes.js | 308 | Express, Vercel | 8 |
| routes/customerRoutes.js | 148 | Express, Vercel | 8 |
| routes/deliveryRoutes.js | 302 | Express, Vercel | 14 |
| routes/dishRoutes.js | 93 | Express, Vercel | 3 |
| routes/mapRoutes.js | 173 | Express, Vercel | 6 |
| routes/orderRoutes.js | 86 | Express, Vercel | 10 |
| routes/otpRoutes.js | 272 | Express, Vercel | 5 |
| routes/razorpayRoutes.js | 41 | Express, Vercel | 6 |
| routes/restaurantRoutes.js | 373 | Express, Vercel | 14 |
| scripts/backup.js | 83 | — | 0 |
| scripts/check-maps.js | 39 | — | 0 |
| scripts/check-mobile.js | 92 | — | 0 |
| scripts/init-production-db.js | 109 | — | 16 |
| scripts/migrate-delivery.js | 76 | — | 6 |
| scripts/migrate-encryption.js | 125 | — | 2 |
| scripts/mobile-test.js | 210 | — | 12 |
| scripts/seedSecureAccounts.js | 172 | — | 4 |
| seed.js | 416 | Express, Vercel | 8 |
| server.js | 160 | Express, Vercel | 21 |
| services/adminLogin.js | 63 | Express, Vercel | 2 |
| services/checkout.js | 76 | Express, Vercel | 5 |
| services/crypto.js | 158 | Express, Vercel | 0 |
| services/delivery.js | 138 | Express, Vercel | 4 |
| services/dispatch.js | 133 | Express, Vercel | 6 |
| services/geocoding.js | 399 | Express, Vercel | 2 |
| services/imageUpload.js | 113 | Express, Vercel | 0 |
| services/loginCodes.js | 15 | Express, Vercel | 2 |
| services/orderResponse.js | 14 | Express, Vercel | 3 |
| services/payments.js | 161 | Express, Vercel | 7 |
| services/realtime.js | 59 | Express, Vercel | 3 |
| services/refunds.js | 48 | Express, Vercel | 3 |
| services/restaurantValidation.js | 22 | Express, Vercel | 0 |
| services/telemetry.js | 77 | Express, Vercel, Practice API | 0 |
| src/App.jsx | 777 | Storefront | 18 |
| src/api.js | 166 | Storefront, Field page | 0 |
| src/components/AdminLogin.jsx | 124 | Storefront | 1 |
| src/components/AdminPanel.jsx | 1190 | Storefront | 3 |
| src/components/AuthModal.jsx | 303 | Storefront | 1 |
| src/components/CartDrawer.jsx | 345 | Storefront | 2 |
| src/components/ContactModal.jsx | 63 | Storefront | 0 |
| src/components/DeliveryDashboard.jsx | 431 | Storefront, Field page | 7 |
| src/components/DishCard.jsx | 59 | Storefront | 0 |
| src/components/DishModal.jsx | 57 | Storefront | 0 |
| src/components/DispatchPanel.jsx | 124 | Storefront | 5 |
| src/components/EntranceMap.jsx | 664 | Storefront, Field page | 5 |
| src/components/ErrorBoundary.jsx | 42 | Storefront | 0 |
| src/components/Footer.jsx | 193 | Storefront | 1 |
| src/components/LocationPicker.jsx | 102 | Storefront, Field page | 2 |
| src/components/Navbar.jsx | 270 | Storefront | 0 |
| src/components/OffersModal.jsx | 70 | Storefront | 0 |
| src/components/OpenRouteMap.jsx | 388 | Storefront, Field page | 2 |
| src/components/OrderNavigation.jsx | 389 | Storefront, Field page | 5 |
| src/components/OrdersModal.jsx | 337 | Storefront | 5 |
| src/components/PartnerPortalModal.jsx | 375 | Storefront | 1 |
| src/components/PopularGallery.jsx | 60 | Storefront | 0 |
| src/components/ProfileModal.jsx | 260 | Storefront | 2 |
| src/components/RestaurantDashboard.jsx | 468 | Storefront | 4 |
| src/components/RideGuidance.jsx | 94 | Storefront, Field page | 1 |
| src/components/RouteMap.jsx | 182 | Storefront, Field page | 5 |
| src/components/delivery.css | 94 | Storefront, Field page | 0 |
| src/components/location.css | 73 | Storefront, Field page | 0 |
| src/components/navigation.css | 234 | Storefront, Field page | 0 |
| src/index.css | 1428 | Storefront | 0 |
| src/main.jsx | 13 | Storefront | 2 |
| src/mobileTest.css | 46 | Field page | 0 |
| src/mobileTest.jsx | 166 | Field page | 4 |
| src/navigation/openRouting.js | 135 | Storefront, Field page | 2 |
| src/navigation/routeProgress.js | 109 | Storefront, Field page | 0 |
| src/navigation/useDirections.js | 136 | Storefront, Field page | 3 |
| src/navigation/useRiderLocation.js | 160 | Storefront, Field page | 3 |
| src/tracking/Trip.jsx | 186 | Storefront, Practice page | 1 |
| src/tracking/trip.css | 19 | Storefront, Practice page | 0 |
| src/tracking/useWakeLock.js | 31 | Storefront, Practice page, Field page | 0 |
| src/useDeliveryEvents.js | 88 | Storefront, Field page | 0 |
| src/utils/googleMapsLoader.js | 40 | Storefront, Field page | 0 |
| start-chefnavi.bat | 5 | — | 0 |
| tests/browser.test.js | 226 | — | 2 |
| tests/data-protection.test.js | 180 | — | 6 |
| tests/delivery.test.js | 214 | — | 7 |
| tests/fixture.js | 85 | — | 8 |
| tests/pin.test.js | 73 | — | 1 |
| tests/remediation.test.js | 93 | — | 1 |
| tests/restaurant-onboarding.test.js | 194 | — | 3 |
| tests/rider-gps.test.js | 85 | — | 1 |
| tests/security.test.js | 270 | — | 5 |
| tests/seed-accounts.test.js | 102 | — | 4 |
| tests/tracking.test.js | 140 | — | 4 |
| vite.config.js | 20 | — | 0 |

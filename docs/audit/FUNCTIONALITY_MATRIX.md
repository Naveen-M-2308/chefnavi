# Functionality status matrix

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## How to read the evidence

Each status applies to the exact scope in the row. A verified synthetic case says nothing about the credentials, data or provider used by the public deployment. A broken public list refers to its customer purpose even when the HTTP request succeeded. “Partially working” includes an exercised subset or disconnected browser and service layers. “Not implemented” refers to the inspected code and can describe an optional feature. Items here overlap. They are neither a severity count nor a readiness score.

| Area | Status | Capability | Evidence or limit |
| --- | --- | --- | --- |
| Core | WORKING AND VERIFIED | Local build, import resolution, lint | 204 modules built and lint passed. Configured checks only |
| Core | WORKING AND VERIFIED | Public layout and empty state | Two viewport checks, no console error or horizontal overflow |
| Core | PARTIALLY WORKING | Accessibility and keyboard operation | Strong automated entry score. History card semantics incomplete, CN-FE-009 |
| Core | WORKING AND VERIFIED | Guest access and role navigation guards | Isolated browser regression |
| Core | IMPLEMENTED BUT NOT VERIFIED | History, back, theme persistence and dialog focus | App, Navbar, ErrorBoundary. All sequences not exercised |
| Core | PARTIALLY WORKING | Loading, retry and rejection display | Some actions suppress failures, CN-FE-008 |
| Core | BROKEN | Contact submission | Success shown with no delivery, CN-FE-005 |
| Core | PARTIALLY WORKING | Support and footer navigation | Placeholder destinations, CN-FE-010 |
| Identity | IMPLEMENTED BUT NOT VERIFIED | Customer registration and validation | authRoutes. Dedicated registration success unconfirmed |
| Identity | WORKING AND VERIFIED | Session cookie, login challenge, sign-out and revocation | Isolated browser and API tests |
| Identity | WORKING AND VERIFIED | Password hashing, sequential refresh and change revocation | Disposable users only. Concurrent renewals remain open, CN-SEC-006 |
| Identity | IMPLEMENTED BUT NOT VERIFIED | All-device controls and reset tokens | Session, authRoutes |
| Identity | NOT IMPLEMENTED | Customer-facing reset and change-password forms | CN-FE-004 |
| Identity | BLOCKED BY MANUAL ACTION | Google, SMS, phone and real partner email challenges | Provider setup or test access M07, M11, M14 |
| Identity | WORKING AND VERIFIED | Admin MFA rejection and challenge behavior | Synthetic email challenge, expiry and reuse tests |
| Identity | BLOCKED BY MANUAL ACTION | Admin delivery to a real mailbox | M07 |
| Customer | BROKEN | Public browse to first order | Empty dishes and restaurants, CN-DEP-001 |
| Customer | IMPLEMENTED BUT NOT VERIFIED | Dish details, gallery, sorting, dietary filters and search | App and dishRoutes. Requires populated catalog |
| Customer | NOT IMPLEMENTED | Dedicated restaurant discovery and search UI | Restaurant list wrapper unused, CN-FE-002 |
| Customer | PARTIALLY WORKING | Promotion list and category navigation | Static merchandising, CN-FE-007 |
| Customer | WORKING AND VERIFIED | Guest basket path | Browser fixture |
| Customer | IMPLEMENTED BUT NOT VERIFIED | All quantity changes, reload and remove combinations | App and CartDrawer |
| Customer | PARTIALLY WORKING | Mixed-restaurant handling | Server rejects, client allows selection, CN-FE-002 |
| Customer | WORKING AND VERIFIED | Order quote, server total, stale prices and coupon caps | Selected checkout cases |
| Customer | IMPLEMENTED BUT NOT VERIFIED | Full delivery-fee and rounding boundary coverage | checkout service and CartDrawer |
| Customer | WORKING AND VERIFIED | Entrance selection, autofill, save and exact pin | Isolated picker, pin and checkout tests |
| Customer | PARTIALLY WORKING | Saved addresses, profile edits and delete errors | CN-SEC-002, CN-FE-008 |
| Customer | WORKING AND VERIFIED | Duplicate order retries and edited request rejection | Parallel fixture COD attempts |
| Customer | WORKING AND VERIFIED | Guest ownership and pin protection | Owner and guest proof tests for tracking |
| Customer | BROKEN | Guest road route with ordinary proof cookie | Proof mismatch in default proxy path, CN-MAP-001 |
| Customer | IMPLEMENTED BUT NOT VERIFIED | Logged-in order history and removal | OrdersModal, orderRoutes, customerRoutes |
| Customer | IMPLEMENTED BUT NOT VERIFIED | Placed order cancellation and review APIs | customerRoutes. No normal UI caller |
| Customer | NOT IMPLEMENTED | Customer cancellation and review buttons | CN-FE-003 |
| Customer | WORKING AND VERIFIED | Delivery-only replay and proximity status | Scoped synthetic tracking tests |
| Customer | PARTIALLY WORKING | Notifications | Timeline, polling and event paths exist. Connection fallback incomplete, CN-BE-006 |
| Customer | NOT IMPLEMENTED | Dedicated persistent notification inbox | No matching model and user workflow found |
| Restaurant | WORKING AND VERIFIED | Onboarding validation, duplicate phone and rejection handling | Synthetic onboarding suite |
| Restaurant | IMPLEMENTED BUT NOT VERIFIED | Portal login, resubmission and profile updates | PartnerPortalModal and restaurantRoutes |
| Restaurant | IMPLEMENTED BUT NOT VERIFIED | Dashboard totals, historical orders and revenue | No complete financial reconciliation |
| Restaurant | WORKING AND VERIFIED | Own menu creation, edits and cross-kitchen guard | Selected isolated workflows |
| Restaurant | IMPLEMENTED BUT NOT VERIFIED | Menu deletion and availability switch | Deletion and full status matrix unverified |
| Restaurant | BLOCKED BY MANUAL ACTION | External image upload and removal | Local upload substitute passed. M09 |
| Restaurant | PARTIALLY WORKING | Publication and suspended kitchen behavior | Different filters in browse, operations and checkout, CN-BE-001 |
| Restaurant | WORKING AND VERIFIED | Incoming order, prepare, ready, pickup PIN refresh | Isolated kitchen and rider handoff |
| Restaurant | IMPLEMENTED BUT NOT VERIFIED | Kitchen rejection through to real refund | Status and refund code, no real ledger |
| Restaurant | PARTIALLY WORKING | Order updates, rider coordination and rejection errors | CN-BE-006, CN-FE-008 |
| Rider | WORKING AND VERIFIED | Registration, approval, login and offline guard | Isolated operator |
| Rider | BROKEN | Existing operator links in B | No delivery login for seven profiles. CN-DB-002 |
| Rider | WORKING AND VERIFIED | GPS permission recovery and one-click online | Emulated positions |
| Rider | BROKEN | Manual location fallback | Callback and API mismatch, CN-FE-001 |
| Rider | WORKING AND VERIFIED | Accuracy, stale location, speed, ordering and heading checks | Synthetic GPS |
| Rider | WORKING AND VERIFIED | Pickup-based discovery, sorting and radius boundary | 5, 15 and 30 km included. 30.1 excluded |
| Rider | WORKING AND VERIFIED | Self-accept, competing accepts, decline and timed offers | Isolated concurrent assignment suite |
| Rider | PARTIALLY WORKING | Renewal after all offers time out | CN-BE-005 |
| Rider | WORKING AND VERIFIED | Restore active order, explicit release and issue resolution | Isolated delivery suite |
| Rider | WORKING AND VERIFIED | Pickup, transition guards, OTP expiry, cash and completion | Selected fixtures |
| Rider | WORKING AND VERIFIED | Single payout on tested completion and retry | No crash between writes in this case |
| Rider | PARTIALLY WORKING | Crash-consistent payout and operator state | Separate writes, CN-BE-002 |
| Rider | IMPLEMENTED BUT NOT VERIFIED | Historical statements, totals and profile persistence | DeliveryDashboard and deliveryRoutes |
| Rider | PARTIALLY WORKING | Reconnect, route retry and GPS loss | Browser cases passed, socket connection failure and timing gaps remain |
| Rider | BLOCKED BY MANUAL ACTION | Physical phone order-to-door trip | M12, M17. No device ride |
| Maps | WORKING AND VERIFIED | Open provider picker fallback and exact point save | Isolated browser test |
| Maps | WORKING AND VERIFIED | Palladam reverse town lookup | Public town result only |
| Maps | PARTIALLY WORKING | Tamil Nadu search and locality ranking | Kethanur ambiguous. Fields incomplete, CN-MAP-002–003 |
| Maps | NOT IMPLEMENTED | Continuous type-ahead in the inspected picker | Explicit submit flow |
| Maps | IMPLEMENTED BUT NOT VERIFIED | POI overlay, Turf circle and map style fallback coverage | Multiple sources in EntranceMap, OpenRouteMap |
| Maps | BLOCKED BY MANUAL ACTION | Google browser layer, traffic and billing | M10–11 if selected |
| Maps | PARTIALLY WORKING | Pickup and customer Start, ETA, reroute and instruction audio | Simulated road flow. CN-MAP-004–005, device ride pending |
| Maps | NOT IMPLEMENTED | Guaranteed background navigation and offline map packs | No such implementation identified |
| Admin | WORKING AND VERIFIED | Backend role boundary and selected protected field checks | Isolated authorization and whitelist tests |
| Admin | IMPLEMENTED BUT NOT VERIFIED | Dashboard, analytics, payments overview and PDF | AdminPanel and adminRoutes |
| Admin | WORKING AND VERIFIED | Spreadsheet export path | Isolated browser export check |
| Admin | PARTIALLY WORKING | Customer, restaurant, dish, rider, coupon and category management | CRUD exists. Relationship and lifecycle gaps, CN-BE-001, CN-BE-003 |
| Admin | PARTIALLY WORKING | Activation, suspension and approvals | Selected role approval covered. State enforcement differs across roles |
| Admin | WORKING AND VERIFIED | Dispatch radius, assignment, issue and adjustment | Isolated assignment and update checks |
| Admin | PARTIALLY WORKING | Order and user filters, search, paging | API supports more than panel, CN-FE-006 |
| Admin | WORKING AND VERIFIED | Customer masking and recorded reveal | Isolated privacy suite |
| Admin | PARTIALLY WORKING | Audit and sensitive views | No security feed screen and broad admin data, CN-FE-006, CN-SEC-004 |
| Admin | NOT IMPLEMENTED | Relationship-safe archive for generic deletion | CN-BE-003 |
| Backend | WORKING AND VERIFIED | Public liveness and readiness responses | Separate anonymous GET checks |
| Backend | PARTIALLY WORKING | Error handling and validation | General guards plus uneven async and status handling, CN-BE-004 |
| Backend | WORKING AND VERIFIED | Authenticated local socket offer and reconnect | Isolated listening server |
| Backend | PARTIALLY WORKING | Serverless event transport | Polling exists. Socket failure path incomplete, CN-BE-006 |
| Payments | WORKING AND VERIFIED | Gateway amount, proof binding and refund state | Mock capture, event and retry cases |
| Payments | BLOCKED BY MANUAL ACTION | Live collection, webhook acceptance, settlement and refund | M08, M17 |
| Database | WORKING AND VERIFIED | Metadata access to A, B and C | Read-only queries from this host |
| Database | PARTIALLY WORKING | Links, location data and indexes | B references and observed index drift, CN-DB-001–002, CN-DB-004 |
| Database | IMPLEMENTED BUT NOT VERIFIED | Connection reuse under serverless concurrency | config/db.js. No stress test |
| Database | PARTIALLY WORKING | Startup separation | Production guard, nonproduction auto-seed risk, CN-DB-003 |
| Database | BLOCKED BY MANUAL ACTION | Live target, backup, restore and key custody | M01–04 |
| Security | WORKING AND VERIFIED | Encryption primitive and keyed lookup | Configured synthetic tests |
| Security | PARTIALLY WORKING | Identity protection across writes | Local configuration and profile update gaps, CN-SEC-001–002 |
| Security | WORKING AND VERIFIED | Selected CSRF, cookie, ownership and role tests | Isolated denial and success cases only |
| Security | IMPLEMENTED BUT NOT VERIFIED | Full NoSQL, XSS, cross-origin and error coverage | Defensive source review only |
| Security | PARTIALLY WORKING | Rate control under shared-store errors | CN-SEC-003 |
| Security | WORKING AND VERIFIED | Runtime advisory command | Zero known runtime findings at check time |
| Release | WORKING AND VERIFIED | Remote read, DNS, public HTTPS, SPA fallback and robot files | No remote writes |
| Release | BLOCKED BY MANUAL ACTION | Push rights, deploy linkage, preview, logs and rollback | M02, M06, M17 |
| Release | NOT IMPLEMENTED | Checked-in GitHub Actions workflows | No workflow directory |
| Release | NOT APPLICABLE | Custom DNS on the observed default host | No separate owner domain supplied |
| Release | PARTIALLY WORKING | Mobile entry performance | Single public measurement, CN-PERF-002 |
| Practice | IMPLEMENTED BUT NOT VERIFIED | SQLite local practice, simulation, pairing and field harness | Source inspection only |
| Practice | NOT APPLICABLE | Razorpay settlement for practice trips | Separate simulated environment |

## Endpoint coverage

The [contract inventory](BACKEND_AUDIT.md) supplies roles, inputs, outputs and client locations. A fixture-flow row here is conservatively partial because a guard, mock or single outcome can be the only exercised behavior. A source-only row makes no runtime claim, even when the underlying service was tested separately. The guest routing issue affects a particular caller of the route endpoint.

| Main method and path | Status | Scope | Findings | Source |
| --- | --- | --- | --- | --- |
| GET /api/admin/dashboard | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-004 | routes/adminRoutes.js:18 |
| GET /api/admin/dishes | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/adminRoutes.js:129 |
| GET /api/admin/orders | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-006 CN-SEC-004 | routes/adminRoutes.js:139 |
| PATCH /api/admin/orders/:id | PARTIALLY WORKING | Fixture flow | CN-BE-002 | routes/adminRoutes.js:170 |
| GET /api/admin/security | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-006 | routes/adminRoutes.js:191 |
| POST /api/admin/orders/:id/refund | PARTIALLY WORKING | Fixture flow | CN-PAY-001 | routes/adminRoutes.js:195 |
| GET /api/admin/dispatch | PARTIALLY WORKING | Fixture flow | CN-PERF-001 | routes/adminRoutes.js:200 |
| PUT /api/admin/dispatch | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:227 |
| GET /api/admin/orders/:id/nearby | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:233 |
| POST /api/admin/orders/:id/resolve | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:238 |
| POST /api/admin/delivery-partners/:id/adjust | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:248 |
| GET /api/admin/orders/export/excel | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:265 |
| GET /api/admin/orders/export/pdf | IMPLEMENTED BUT NOT VERIFIED | Source | CN-PERF-001 | routes/adminRoutes.js:303 |
| GET /api/admin/payments | IMPLEMENTED BUT NOT VERIFIED | Source | CN-PERF-001 | routes/adminRoutes.js:354 |
| GET /api/admin/customers | PARTIALLY WORKING | Fixture flow | CN-FE-006 | routes/adminRoutes.js:395 |
| PATCH /api/admin/customers/:id | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/adminRoutes.js:447 |
| GET /api/admin/pending-partners | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/adminRoutes.js:529 |
| PATCH /api/admin/partners/:userId/approve | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:548 |
| DELETE /api/admin/partners/:userId/reject | PARTIALLY WORKING | Fixture flow | — | routes/adminRoutes.js:571 |
| GET /api/auth/session | PARTIALLY WORKING | Fixture flow | — | routes/authRoutes.js:20 |
| GET /api/auth/sessions | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:28 |
| POST /api/auth/logout | PARTIALLY WORKING | Fixture flow | — | routes/authRoutes.js:32 |
| POST /api/auth/logout-all | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:32 |
| POST /api/auth/refresh | PARTIALLY WORKING | Fixture flow | CN-SEC-006 CN-FE-004 | routes/authRoutes.js:41 |
| POST /api/auth/register | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:79 |
| POST /api/auth/login | PARTIALLY WORKING | Fixture flow | — | routes/authRoutes.js:109 |
| POST /api/auth/google | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:144 |
| GET /api/auth/me | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:189 |
| POST /api/auth/truecaller | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/authRoutes.js:193 |
| POST /api/auth/change-password | PARTIALLY WORKING | Fixture flow | CN-FE-004 | routes/authRoutes.js:234 |
| POST /api/auth/forgot-password | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-004 | routes/authRoutes.js:254 |
| POST /api/auth/reset-password | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-004 | routes/authRoutes.js:282 |
| PUT /api/customer/profile | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-002 | routes/customerRoutes.js:21 |
| GET /api/customer/addresses | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/customerRoutes.js:45 |
| POST /api/customer/addresses | PARTIALLY WORKING | Fixture flow | — | routes/customerRoutes.js:54 |
| DELETE /api/customer/addresses/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-008 | routes/customerRoutes.js:77 |
| PATCH /api/customer/orders/:id/cancel | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-003 | routes/customerRoutes.js:87 |
| DELETE /api/customer/orders | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/customerRoutes.js:103 |
| POST /api/customer/reviews | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-003 | routes/customerRoutes.js:113 |
| POST /api/delivery/register | PARTIALLY WORKING | Fixture flow | — | routes/deliveryRoutes.js:22 |
| POST /api/delivery/login | PARTIALLY WORKING | Fixture flow | — | routes/deliveryRoutes.js:46 |
| GET /api/delivery/me/dashboard | PARTIALLY WORKING | Fixture flow | CN-PERF-001 CN-BE-005 | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/nearby | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-005 | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/active | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/history | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/earnings | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/profile | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/deliveryRoutes.js:85 |
| PUT /api/delivery/me/profile | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-002 | routes/deliveryRoutes.js:86 |
| PATCH /api/delivery/me/status | PARTIALLY WORKING | Fixture flow | CN-FE-001 | routes/deliveryRoutes.js:107 |
| PATCH /api/delivery/me/location | PARTIALLY WORKING | Fixture flow | CN-FE-001 | routes/deliveryRoutes.js:121 |
| PATCH /api/delivery/me/orders/:id/location | PARTIALLY WORKING | Fixture flow | — | routes/deliveryRoutes.js:121 |
| POST /api/delivery/me/orders/:id/accept | PARTIALLY WORKING | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:163 |
| POST /api/delivery/me/orders/:id/decline | PARTIALLY WORKING | Fixture flow | CN-BE-005 | routes/deliveryRoutes.js:169 |
| POST /api/delivery/me/orders/:id/reject | PARTIALLY WORKING | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:174 |
| POST /api/delivery/me/orders/:id/request-destination | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/deliveryRoutes.js:180 |
| POST /api/delivery/me/orders/:id/issues | PARTIALLY WORKING | Fixture flow | — | routes/deliveryRoutes.js:198 |
| PATCH /api/delivery/me/orders/:id | PARTIALLY WORKING | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:221 |
| GET /api/dishes | BROKEN | Public 200 empty | CN-DEP-001 CN-BE-001 | routes/dishRoutes.js:8 |
| GET /api/dishes/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-001 | routes/dishRoutes.js:43 |
| POST /api/dishes | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/dishRoutes.js:64 |
| PUT /api/dishes/:id | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/dishRoutes.js:73 |
| DELETE /api/dishes/:id | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/dishRoutes.js:83 |
| POST /api/maps/search | IMPLEMENTED BUT NOT VERIFIED | Source | CN-MAP-002 CN-MAP-003 | routes/mapRoutes.js:94 |
| POST /api/maps/pois | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/mapRoutes.js:103 |
| POST /api/maps/route | PARTIALLY WORKING | Fixture flow | CN-MAP-001 CN-MAP-004 CN-MAP-005 | routes/mapRoutes.js:108 |
| POST /api/orders/quote | PARTIALLY WORKING | Fixture flow | CN-FE-002 | routes/orderRoutes.js:15 |
| POST /api/orders | PARTIALLY WORKING | Fixture flow | CN-PAY-001 CN-BE-001 | routes/orderRoutes.js:21 |
| GET /api/orders/my | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/orderRoutes.js:26 |
| GET /api/orders/location-requests | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/orderRoutes.js:32 |
| GET /api/orders/track/:orderNumber | PARTIALLY WORKING | Fixture flow | — | routes/orderRoutes.js:39 |
| PATCH /api/orders/:id/destination | PARTIALLY WORKING | Fixture flow | CN-MAP-003 | routes/orderRoutes.js:53 |
| POST /api/orders/:id/otp | PARTIALLY WORKING | Fixture flow | — | routes/orderRoutes.js:67 |
| PATCH /api/orders/:id/status | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/orderRoutes.js:80 |
| POST /api/otp/send | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/otpRoutes.js:16 |
| POST /api/otp/verify | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/otpRoutes.js:98 |
| POST /api/otp/email/send | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/otpRoutes.js:145 |
| POST /api/otp/email/verify | PARTIALLY WORKING | Fixture flow | — | routes/otpRoutes.js:188 |
| POST /api/otp/firebase | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/otpRoutes.js:224 |
| POST /api/create-order | PARTIALLY WORKING | Fixture flow | CN-PAY-001 | routes/razorpayRoutes.js:12 |
| POST /api/verify-payment | IMPLEMENTED BUT NOT VERIFIED | Source | CN-PAY-001 | routes/razorpayRoutes.js:17 |
| GET /api/restaurants | BROKEN | Public 200 empty | CN-DEP-001 CN-FE-002 | routes/restaurantRoutes.js:35 |
| POST /api/restaurants/register | PARTIALLY WORKING | Fixture flow | — | routes/restaurantRoutes.js:48 |
| GET /api/restaurants/me/dashboard | IMPLEMENTED BUT NOT VERIFIED | Source | CN-PERF-001 | routes/restaurantRoutes.js:136 |
| PUT /api/restaurants/me/profile | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/restaurantRoutes.js:163 |
| PUT /api/restaurants/me/resubmit | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/restaurantRoutes.js:203 |
| POST /api/restaurants/me/upload | PARTIALLY WORKING | Fixture flow | — | routes/restaurantRoutes.js:237 |
| DELETE /api/restaurants/me/upload | IMPLEMENTED BUT NOT VERIFIED | Source | — | routes/restaurantRoutes.js:259 |
| GET /api/restaurants/me/dishes | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-001 | routes/restaurantRoutes.js:281 |
| POST /api/restaurants/me/dishes | PARTIALLY WORKING | Fixture flow | — | routes/restaurantRoutes.js:292 |
| PUT /api/restaurants/me/dishes/:id | PARTIALLY WORKING | Fixture flow | — | routes/restaurantRoutes.js:308 |
| DELETE /api/restaurants/me/dishes/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-008 | routes/restaurantRoutes.js:318 |
| GET /api/restaurants/me/orders | PARTIALLY WORKING | Fixture flow | CN-PERF-001 | routes/restaurantRoutes.js:328 |
| PATCH /api/restaurants/me/orders/:id | PARTIALLY WORKING | Fixture flow | CN-FE-008 | routes/restaurantRoutes.js:337 |
| POST /api/restaurants/me/orders/:id/pickup-otp/refresh | PARTIALLY WORKING | Fixture flow | — | routes/restaurantRoutes.js:344 |
| GET /api/restaurants/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-002 | routes/restaurantRoutes.js:354 |
| GET /api/admin/restaurants | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-001 | routes/adminRoutes.js:472 + 514 |
| POST /api/admin/restaurants | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-001 | routes/adminRoutes.js:481 + 514 |
| PUT /api/admin/restaurants/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-001 | routes/adminRoutes.js:490 + 514 |
| DELETE /api/admin/restaurants/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-003 | routes/adminRoutes.js:503 + 514 |
| GET /api/admin/categories | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:472 + 518 |
| POST /api/admin/categories | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:481 + 518 |
| PUT /api/admin/categories/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:490 + 518 |
| DELETE /api/admin/categories/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-003 | routes/adminRoutes.js:503 + 518 |
| GET /api/admin/delivery-partners | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-004 | routes/adminRoutes.js:472 + 521 |
| POST /api/admin/delivery-partners | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-004 | routes/adminRoutes.js:481 + 521 |
| PUT /api/admin/delivery-partners/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-SEC-004 | routes/adminRoutes.js:490 + 521 |
| DELETE /api/admin/delivery-partners/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-003 | routes/adminRoutes.js:503 + 521 |
| GET /api/admin/coupons | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:472 + 525 |
| POST /api/admin/coupons | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:481 + 525 |
| PUT /api/admin/coupons/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-FE-007 | routes/adminRoutes.js:490 + 525 |
| DELETE /api/admin/coupons/:id | IMPLEMENTED BUT NOT VERIFIED | Source | CN-BE-003 | routes/adminRoutes.js:503 + 525 |
| GET /api/health | WORKING AND VERIFIED | Public 200 | — | server.js:83 |
| GET /api/health/ready | WORKING AND VERIFIED | Public 200 | — | server.js:93 |
| POST /api/razorpay/webhook | PARTIALLY WORKING | Fixture flow | CN-PAY-001 | server.js:78 + routes/razorpayRoutes.js:27 |

## Separate tools

| Tool route | Status | Function | Source |
| --- | --- | --- | --- |
| GET /pair | IMPLEMENTED BUT NOT VERIFIED | Phone pairing | live/server.js:49 |
| GET /api/restaurants | IMPLEMENTED BUT NOT VERIFIED | Store | live/server.js:74 |
| GET /api/orders | IMPLEMENTED BUT NOT VERIFIED | Selectors | live/server.js:75 |
| POST /api/orders | IMPLEMENTED BUT NOT VERIFIED | Cart | live/server.js:80 |
| GET /api/orders/:id | IMPLEMENTED BUT NOT VERIFIED | Track and Rider | live/server.js:85 |
| POST /api/orders/:id/status | IMPLEMENTED BUT NOT VERIFIED | Handoffs | live/server.js:92 |
| POST /api/orders/:id/location | IMPLEMENTED BUT NOT VERIFIED | Real GPS | live/server.js:102 |
| POST /api/orders/:id/simulate | IMPLEMENTED BUT NOT VERIFIED | Simulator | live/server.js:116 |
| GET /api/route | IMPLEMENTED BUT NOT VERIFIED | Trip | live/server.js:151 |
| GET /api/ops/summary | IMPLEMENTED BUT NOT VERIFIED | Fleet | live/server.js:158 |
| GET /api/geocode | IMPLEMENTED BUT NOT VERIFIED | Pin search | live/server.js:164 |
| GET /open/:role/:key | IMPLEMENTED BUT NOT VERIFIED | Field entry | scripts/mobile-test.js:101 |
| POST /ride-login | IMPLEMENTED BUT NOT VERIFIED | Field rider | scripts/mobile-test.js:116 |
| GET /field/state | IMPLEMENTED BUT NOT VERIFIED | Field desk | scripts/mobile-test.js:132 |
| POST /field/send | IMPLEMENTED BUT NOT VERIFIED | Field desk | scripts/mobile-test.js:151 |
| POST /field/refresh | IMPLEMENTED BUT NOT VERIFIED | Field desk | scripts/mobile-test.js:183 |

## Release scores

Customer, restaurant, delivery, admin, maps, payments, data, security, backend, frontend, operations and practice readiness are **UNKNOWN**. Production role workflows and failure states lack representative coverage. A proportion of these rows would weight repeated capabilities and isolated test cases arbitrarily.

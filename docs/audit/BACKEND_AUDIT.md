# Backend review and complete API inventory

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Request path

`server.js:21–81` sets one trusted proxy hop, Helmet and a credentialed origin policy. The API layer sets no-store, checks secure transport in production, checks Origin and the custom browser write header, and records selected writes after response. The gateway receives raw JSON before the 512 kB JSON parser, operator scrubber and general rate limiter. Signed raw webhooks have their own validation. `server.js:107–116` mounts ten route modules. There is no separate controllers folder.

`services/delivery.js:10–22` converts expected status errors, duplicate-key conflicts, validation and casting errors. Other routes have local catches. Production strips the top-level error property. Unhandled errors reach `server.js:118–122`. One approval middleware has no explicit async rejection forwarding under Express 4 (CN-BE-004). Authentication POSTs are limited at the mount and many handlers also use the same limiter. Verify the effective budget with normal preview login flows before changing thresholds.

**Highest cross-layer mismatches** — The rider manual fallback references a nonexistent client method and sends the wrong online shape (CN-FE-001). The default guest route demands a header even when the valid browser cookie is available (CN-MAP-001). Existing formal wrappers have matching method/path registrations including dynamically generated CRUD. Six wrapper methods have no matching call in the main browser graph. `verifyRazorpayPayment` is superseded in the active flow by signed final order placement. The protected password, token renewal and security event APIs lack normal user controls. A path match alone does not demonstrate a working screen.

## Main service · 114 method/path pairs

A, C, K and R mean authenticated admin, customer, restaurant and delivery roles. K requires a linked kitchen, with rejected applicants restricted to the permitted onboarding path and approved operations separately gated. R requires an active approved linked rider. Owner means the owning customer or a guest with order proof. Optional means an absent session is allowed and an invalid presented session can still fail. Public OTP supports customer phone login or customer and partner email challenges according to path. “Guest/C” permits a guest or customer. Session indicates any valid authenticated session. A signed gateway request is independent of browser authentication.

Parameters after a colon in a path are mandatory. Other inputs below summarize query or body fields. GPS includes lat/lng, accuracy and timestamp with optional speed and heading. A checkout includes item IDs and quantities, customer details, confirmed deliveryLocation, method, price expectation, optional promo and clientOrderId. Card/UPI finalization adds gateway proof. Browser calls use credentials and X-ChefNavi. Success is JSON 200 unless marked otherwise. Session responses use cookies in browsers. Common failures include 400 invalid input, 401 missing session, 403 access denied, 404 absent object, 409 stale or conflicting state, 410 expiry, 429 limit and 503 dependency failure.

**Evidence key** — Public rows represent anonymous GETs. Fixture flow means at least one relevant path through the isolated suite, which may be a guard, mock or failure path. Source means inspected without claiming execution of the endpoint. A dash in findings means no separate confirmed finding recorded. Client L numbers refer to `src/api.js`. Source references in the last column identify server registration. Generic CRUD lists both the factory and its field whitelist.

| Method and endpoint | Access | Parameters | Expected response | Client method and surface | Evidence | Finding | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GET /api/admin/dashboard | A | — | KPIs, recentOrders | adminDashboard L130 · AdminPanel | Source | CN-SEC-004 | routes/adminRoutes.js:18 |
| GET /api/admin/dishes | A | — | dishes | adminDishes L134 · AdminPanel | Source | — | routes/adminRoutes.js:129 |
| GET /api/admin/orders | A | status, search, page, limit | orders, total, page, limit | adminOrders L138 · AdminPanel | Source | CN-FE-006 CN-SEC-004 | routes/adminRoutes.js:139 |
| PATCH /api/admin/orders/:id | A | status or deliveryPartner.partnerId | order | adminUpdateOrder L139 · AdminPanel, DispatchPanel | Fixture flow | CN-BE-002 | routes/adminRoutes.js:170 |
| GET /api/admin/security | A | — | events, latest 100 | No browser wrapper | Source | CN-FE-006 | routes/adminRoutes.js:191 |
| POST /api/admin/orders/:id/refund | A | — | order | syncRefund L48 · AdminPanel | Fixture flow | CN-PAY-001 | routes/adminRoutes.js:195 |
| GET /api/admin/dispatch | A | — | config, riders, pings, cache, sockets, orders | dispatch L116 · DispatchPanel | Fixture flow | CN-PERF-001 | routes/adminRoutes.js:200 |
| PUT /api/admin/dispatch | A | radiusKm, countdown, payout | config | configure L117 · DispatchPanel | Fixture flow | — | routes/adminRoutes.js:227 |
| GET /api/admin/orders/:id/nearby | A | — | riders | nearbyRiders L118 · DispatchPanel | Fixture flow | — | routes/adminRoutes.js:233 |
| POST /api/admin/orders/:id/resolve | A | resolution | order | resolve L119 · DispatchPanel | Fixture flow | — | routes/adminRoutes.js:238 |
| POST /api/admin/delivery-partners/:id/adjust | A | amount, reason | earnings | adjust L120 · DispatchPanel | Fixture flow | — | routes/adminRoutes.js:248 |
| GET /api/admin/orders/export/excel | A | — | CSV up to 5000 | exportOrdersExcel L140 · AdminPanel | Fixture flow | — | routes/adminRoutes.js:265 |
| GET /api/admin/orders/export/pdf | A | — | PDF | exportOrdersPdf L141 · AdminPanel | Source | CN-PERF-001 | routes/adminRoutes.js:303 |
| GET /api/admin/payments | A | — | payments and summary | adminPayments L142 · AdminPanel | Source | CN-PERF-001 | routes/adminRoutes.js:354 |
| GET /api/admin/customers | A | page, limit, reveal | customers, page, limit | adminCustomers L143 · AdminPanel | Fixture flow | CN-FE-006 | routes/adminRoutes.js:395 |
| PATCH /api/admin/customers/:id | A | isActive | customer | adminToggleCustomer L144 · AdminPanel | Source | — | routes/adminRoutes.js:447 |
| GET /api/admin/pending-partners | A | — | pendingPartners | adminPendingPartners L131 · AdminPanel | Source | — | routes/adminRoutes.js:529 |
| PATCH /api/admin/partners/:userId/approve | A | — | user | adminApprovePartner L132 · AdminPanel | Fixture flow | — | routes/adminRoutes.js:548 |
| DELETE /api/admin/partners/:userId/reject | A | reason for kitchen | message, rejection reason | adminRejectPartner L133 · AdminPanel | Fixture flow | — | routes/adminRoutes.js:571 |
| GET /api/auth/session | Optional | — | user or null | session L45 · App | Fixture flow | — | routes/authRoutes.js:20 |
| GET /api/auth/sessions | Session | — | sessions | sessions L46 · ProfileModal | Source | — | routes/authRoutes.js:28 |
| POST /api/auth/logout | Session | — | success | logout L47 · App, mobileTest | Fixture flow | — | routes/authRoutes.js:32 |
| POST /api/auth/logout-all | Session | — | success, revoke all | logout L47 · App, mobileTest | Source | — | routes/authRoutes.js:32 |
| POST /api/auth/refresh | Refresh | refresh cookie or refreshToken | rotated session | No browser wrapper | Fixture flow | CN-SEC-006 CN-FE-004 | routes/authRoutes.js:41 |
| POST /api/auth/register | Public | name, email, password, phone, address | user and session | register L42 · AuthModal | Source | — | routes/authRoutes.js:79 |
| POST /api/auth/login | Public | email, password, portal, adminCode | session or 202 challenge | login L41 · AdminLogin, AuthModal, PartnerPortalModal | Fixture flow | — | routes/authRoutes.js:109 |
| POST /api/auth/google | Public | credential | customer session | googleLogin L43 · AuthModal | Source | — | routes/authRoutes.js:144 |
| GET /api/auth/me | Session | — | user | me L49 · mobileTest | Source | — | routes/authRoutes.js:189 |
| POST /api/auth/truecaller | Public | accessToken, endpoint, role | customer session | truecallerLogin L44 · no caller | Source | — | routes/authRoutes.js:193 |
| POST /api/auth/change-password | Session | currentPassword, newPassword | success and revocation | No browser wrapper | Fixture flow | CN-FE-004 | routes/authRoutes.js:234 |
| POST /api/auth/forgot-password | Public | email | generic response | No browser wrapper | Source | CN-FE-004 | routes/authRoutes.js:254 |
| POST /api/auth/reset-password | Public | token, newPassword | success | No browser wrapper | Source | CN-FE-004 | routes/authRoutes.js:282 |
| PUT /api/customer/profile | C | name, phone, address, avatar, gender | user | updateProfile L72 · ProfileModal | Source | CN-SEC-002 | routes/customerRoutes.js:21 |
| GET /api/customer/addresses | C | — | addresses | getAddresses L73 · CartDrawer, ProfileModal | Source | — | routes/customerRoutes.js:45 |
| POST /api/customer/addresses | C | label, phone, deliveryLocation or address fields, isDefault | 201 address | addAddress L74 · ProfileModal | Fixture flow | — | routes/customerRoutes.js:54 |
| DELETE /api/customer/addresses/:id | C | — | message | deleteAddress L75 · ProfileModal | Source | CN-FE-008 | routes/customerRoutes.js:77 |
| PATCH /api/customer/orders/:id/cancel | C | placed only | order | cancelMyOrder L71 · no caller | Source | CN-FE-003 | routes/customerRoutes.js:87 |
| DELETE /api/customer/orders | C | — | message and hiddenCount | clearMyOrders L62 · OrdersModal | Source | — | routes/customerRoutes.js:103 |
| POST /api/customer/reviews | C | restaurantId, dishId, orderId, rating, comment | 201 review | submitReview L76 · no caller | Source | CN-FE-003 | routes/customerRoutes.js:113 |
| POST /api/delivery/register | Public | name, email, phone, vehicle, licence, photo, password, verificationId | 201 pendingApproval and user | registerDelivery L110 · PartnerPortalModal | Fixture flow | — | routes/deliveryRoutes.js:22 |
| POST /api/delivery/login | Public | email, password | approved session | riderLogin L111 · PartnerPortalModal | Fixture flow | — | routes/deliveryRoutes.js:46 |
| GET /api/delivery/me/dashboard | R | — | partner, orders, availableOrders, stats, config, eligibility | deliveryDashboard L121 · DeliveryDashboard | Fixture flow | CN-PERF-001 CN-BE-005 | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/nearby | R | — | availableOrders | No browser wrapper | Source | CN-BE-005 | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/active | R | — | order or null | No browser wrapper | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/history | R | — | completed orders | No browser wrapper | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/earnings | R | — | stats | No browser wrapper | Source | — | routes/deliveryRoutes.js:63 |
| GET /api/delivery/me/profile | R | — | partner | No browser wrapper | Source | — | routes/deliveryRoutes.js:85 |
| PUT /api/delivery/me/profile | R | name, zone, phone, bankDetails, profileImage | partner | deliveryUpdateProfile L122 · DeliveryDashboard | Source | CN-SEC-002 | routes/deliveryRoutes.js:86 |
| PATCH /api/delivery/me/status | R | online boolean, GPS when online | partner | riderStatus L112 · DeliveryDashboard | Fixture flow | CN-FE-001 | routes/deliveryRoutes.js:107 |
| PATCH /api/delivery/me/location | R | GPS | updatedAt | riderFix L113 · useRiderLocation | Fixture flow | CN-FE-001 | routes/deliveryRoutes.js:121 |
| PATCH /api/delivery/me/orders/:id/location | R | GPS for assignment | updatedAt | No browser wrapper | Fixture flow | — | routes/deliveryRoutes.js:121 |
| POST /api/delivery/me/orders/:id/accept | R | current offer | order | deliveryAcceptOrder L123 · DeliveryDashboard | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:163 |
| POST /api/delivery/me/orders/:id/decline | R | current offer | released | decline L114 · DeliveryDashboard | Fixture flow | CN-BE-005 | routes/deliveryRoutes.js:169 |
| POST /api/delivery/me/orders/:id/reject | R | reason before pickup | released | deliveryRejectOrder L125 · DeliveryDashboard | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:174 |
| POST /api/delivery/me/orders/:id/request-destination | R | after pickup | order | requestDestination L124 · DeliveryDashboard | Source | — | routes/deliveryRoutes.js:180 |
| POST /api/delivery/me/orders/:id/issues | R | reason | order | reportIssue L115 · DeliveryDashboard | Fixture flow | — | routes/deliveryRoutes.js:198 |
| PATCH /api/delivery/me/orders/:id | R | deliveryStatus, pickupOtp or deliveryOtp or cashCollected | order | deliveryUpdateOrder L126 · DeliveryDashboard | Fixture flow | CN-BE-002 | routes/deliveryRoutes.js:221 |
| GET /api/dishes | Public | category, search, veg, spicy, featured, sort | dishes and count | getDishes L40 · App | Public 200 empty | CN-DEP-001 CN-BE-001 | routes/dishRoutes.js:8 |
| GET /api/dishes/:id | Public | — | dish | No browser wrapper | Source | CN-BE-001 | routes/dishRoutes.js:43 |
| POST /api/dishes | A | dish fields | 201 dish | createDish L135 · AdminPanel | Source | — | routes/dishRoutes.js:64 |
| PUT /api/dishes/:id | A | allowed dish fields | dish | updateDish L136 · AdminPanel | Source | — | routes/dishRoutes.js:73 |
| DELETE /api/dishes/:id | A | — | message | deleteDish L137 · AdminPanel | Source | — | routes/dishRoutes.js:83 |
| POST /api/maps/search | Guest/C/K/A | q or lat,lng | places | lookup L67 · EntranceMap | Source | CN-MAP-002 CN-MAP-003 | routes/mapRoutes.js:94 |
| POST /api/maps/pois | Optional | south, west, north, east | POI data | nearbyPois L68 · EntranceMap | Source | — | routes/mapRoutes.js:103 |
| POST /api/maps/route | R/C/A or guest proof | locations, costing, alternates, guest orderNumber | trip with alternates | calculateRoute L69 · openRouting | Fixture flow | CN-MAP-001 CN-MAP-004 CN-MAP-005 | routes/mapRoutes.js:108 |
| POST /api/orders/quote | Guest/C | items, promoCode | subtotal, discount, total | quote L56 · CartDrawer | Fixture flow | CN-FE-002 | routes/orderRoutes.js:15 |
| POST /api/orders | Guest/C | checkout, optional captured-payment proof | 201 order and guest proof when needed | placeOrder L59 · CartDrawer | Fixture flow | CN-PAY-001 CN-BE-001 | routes/orderRoutes.js:21 |
| GET /api/orders/my | C | — | orders | getMyOrders L60 · OrdersModal | Source | — | routes/orderRoutes.js:26 |
| GET /api/orders/location-requests | C | — | orderNumber or null | locationRequests L61 · OrdersModal | Source | — | routes/orderRoutes.js:32 |
| GET /api/orders/track/:orderNumber | Owner/A | — | safe order and permitted trail | trackOrder L63 · OrdersModal | Fixture flow | — | routes/orderRoutes.js:39 |
| PATCH /api/orders/:id/destination | Owner/A | deliveryLocation | updated order | confirmDestination L64 · LocationPicker | Fixture flow | CN-MAP-003 | routes/orderRoutes.js:53 |
| POST /api/orders/:id/otp | Owner | eligible stage | order with OTP | newDeliveryCode L66 · OrdersModal | Fixture flow | — | routes/orderRoutes.js:67 |
| PATCH /api/orders/:id/status | A | status | order | No browser wrapper | Source | — | routes/orderRoutes.js:80 |
| POST /api/otp/send | Public OTP | phone, role | SMS result | No browser wrapper | Source | — | routes/otpRoutes.js:16 |
| POST /api/otp/verify | Public OTP | phone, otp, role, name | session | No browser wrapper | Source | — | routes/otpRoutes.js:98 |
| POST /api/otp/email/send | Public OTP | email, role | dispatch result | sendEmailOtp L52 · AuthModal, PartnerPortalModal | Source | — | routes/otpRoutes.js:145 |
| POST /api/otp/email/verify | Public OTP | email, otp, role, name | session or verificationId | verifyEmailOtp L53 · AuthModal, PartnerPortalModal | Fixture flow | — | routes/otpRoutes.js:188 |
| POST /api/otp/firebase | Public OTP | idToken, role, name | session | No browser wrapper | Source | — | routes/otpRoutes.js:224 |
| POST /api/create-order | Guest/C | checkout with online method | gateway order and amount or existing order | createRazorpayOrder L57 · CartDrawer | Fixture flow | CN-PAY-001 | routes/razorpayRoutes.js:12 |
| POST /api/verify-payment | Guest/C | gateway IDs, signature, clientOrderId | success and payment references | verifyRazorpayPayment L58 · no caller | Source | CN-PAY-001 | routes/razorpayRoutes.js:17 |
| GET /api/restaurants | Public | — | restaurants | getRestaurants L79 · no caller | Public 200 empty | CN-DEP-001 CN-FE-002 | routes/restaurantRoutes.js:35 |
| POST /api/restaurants/register | Public | owner, email, password, verificationId, restaurant, address, city, PIN, phone, optional license and cuisine | 201 application | registerRestaurant L83 · PartnerPortalModal | Fixture flow | — | routes/restaurantRoutes.js:48 |
| GET /api/restaurants/me/dashboard | K | — | restaurant, stats, recentOrders | restaurantDashboard L84 · RestaurantDashboard | Source | CN-PERF-001 | routes/restaurantRoutes.js:136 |
| PUT /api/restaurants/me/profile | K | identity, hours, open state, imagery, pickupLocation | restaurant | restaurantUpdateProfile L85 · RestaurantDashboard | Source | — | routes/restaurantRoutes.js:163 |
| PUT /api/restaurants/me/resubmit | K rejected | corrected application fields | restaurant, message | restaurantResubmit L86 · RestaurantDashboard | Source | — | routes/restaurantRoutes.js:203 |
| POST /api/restaurants/me/upload | K | multipart image and assetType | 201 asset metadata | restaurantUploadImage L87 · RestaurantDashboard | Fixture flow | — | routes/restaurantRoutes.js:237 |
| DELETE /api/restaurants/me/upload | K | publicId | deleted | restaurantDeleteImage L100 · RestaurantDashboard | Source | — | routes/restaurantRoutes.js:259 |
| GET /api/restaurants/me/dishes | K approved | — | dishes | restaurantDishes L101 · RestaurantDashboard | Source | CN-BE-001 | routes/restaurantRoutes.js:281 |
| POST /api/restaurants/me/dishes | K approved | menu fields | 201 dish | restaurantAddDish L102 · RestaurantDashboard | Fixture flow | — | routes/restaurantRoutes.js:292 |
| PUT /api/restaurants/me/dishes/:id | K approved | menu fields including inStock | dish | restaurantUpdateDish L103 · RestaurantDashboard | Fixture flow | — | routes/restaurantRoutes.js:308 |
| DELETE /api/restaurants/me/dishes/:id | K approved | — | message | restaurantDeleteDish L104 · RestaurantDashboard | Source | CN-FE-008 | routes/restaurantRoutes.js:318 |
| GET /api/restaurants/me/orders | K approved | — | kitchen orders, pickup code and approach if eligible | restaurantOrders L105 · RestaurantDashboard | Fixture flow | CN-PERF-001 | routes/restaurantRoutes.js:328 |
| PATCH /api/restaurants/me/orders/:id | K approved | status | kitchen order | restaurantUpdateOrder L106 · RestaurantDashboard | Fixture flow | CN-FE-008 | routes/restaurantRoutes.js:337 |
| POST /api/restaurants/me/orders/:id/pickup-otp/refresh | K approved | pending pickup | kitchen order | restaurantRefreshPickupOtp L107 · RestaurantDashboard | Fixture flow | — | routes/restaurantRoutes.js:344 |
| GET /api/restaurants/:id | Public | — | restaurant, dishes, reviews | getRestaurantById L80 · no caller | Source | CN-FE-002 | routes/restaurantRoutes.js:354 |
| GET /api/admin/restaurants | A | — | items | adminRestaurants L145 · AdminPanel | Source | CN-BE-001 | routes/adminRoutes.js:472 + 514 |
| POST /api/admin/restaurants | A | branch fields, status, geo | 201 item | createRestaurant L146 · AdminPanel | Source | CN-BE-001 | routes/adminRoutes.js:481 + 514 |
| PUT /api/admin/restaurants/:id | A | branch fields, status, geo | item | updateRestaurant L147 · AdminPanel | Source | CN-BE-001 | routes/adminRoutes.js:490 + 514 |
| DELETE /api/admin/restaurants/:id | A | — | message | deleteRestaurant L148 · AdminPanel | Source | CN-BE-003 | routes/adminRoutes.js:503 + 514 |
| GET /api/admin/categories | A | — | items | adminCategories L149 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:472 + 518 |
| POST /api/admin/categories | A | name, slug, icon, sort, isActive | 201 item | createCategory L150 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:481 + 518 |
| PUT /api/admin/categories/:id | A | name, slug, icon, sort, isActive | item | updateCategory L151 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:490 + 518 |
| DELETE /api/admin/categories/:id | A | — | message | deleteCategory L152 · AdminPanel | Source | CN-BE-003 | routes/adminRoutes.js:503 + 518 |
| GET /api/admin/delivery-partners | A | — | items | adminRiders L153 · AdminPanel | Source | CN-SEC-004 | routes/adminRoutes.js:472 + 521 |
| POST /api/admin/delivery-partners | A | identity, vehicle, bank, status | 201 item | createRider L154 · AdminPanel | Source | CN-SEC-004 | routes/adminRoutes.js:481 + 521 |
| PUT /api/admin/delivery-partners/:id | A | identity, vehicle, bank, status | item | updateRider L155 · AdminPanel | Source | CN-SEC-004 | routes/adminRoutes.js:490 + 521 |
| DELETE /api/admin/delivery-partners/:id | A | — | message | deleteRider L156 · AdminPanel | Source | CN-BE-003 | routes/adminRoutes.js:503 + 521 |
| GET /api/admin/coupons | A | — | items | adminCoupons L157 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:472 + 525 |
| POST /api/admin/coupons | A | code, discount, bounds, expiry | 201 item | createCoupon L158 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:481 + 525 |
| PUT /api/admin/coupons/:id | A | code, discount, bounds, expiry | item | updateCoupon L159 · AdminPanel | Source | CN-FE-007 | routes/adminRoutes.js:490 + 525 |
| DELETE /api/admin/coupons/:id | A | — | message | deleteCoupon L160 · AdminPanel | Source | CN-BE-003 | routes/adminRoutes.js:503 + 525 |
| GET /api/health | Public | — | process status and current connection | Monitor | Public 200 | — | server.js:83 |
| GET /api/health/ready | Public | — | readiness or unavailable | Monitor | Public 200 | — | server.js:93 |
| POST /api/razorpay/webhook | Signed gateway | raw signed event with payment or refund entity | received | Provider | Fixture flow | CN-PAY-001 | server.js:78 + routes/razorpayRoutes.js:27 |

## Separate tools · 16 additional operations

These registrations have different hosts or ports. Every row here is source-reviewed only for this phase. The single-operator practice desk trusts local role switching, so its simulated PINs and roles cannot establish production authorization. The phone pairing route is handled by path middleware, listed as the normal browser GET. Do not publish a local desk as an unrestricted site.

| Operation | Access | Inputs | Result | Surface | Source |
| --- | --- | --- | --- | --- | --- |
| GET /pair | HTTPS session key | key | paired rider cookie, redirect | Phone pairing | live/server.js:49 |
| GET /api/restaurants | Desk or paired | — | seed catalog | Store | live/server.js:74 |
| GET /api/orders | Desk or paired rider | role | order views | Selectors | live/server.js:75 |
| POST /api/orders | Desk | shop, pickup, items, drop coordinates, address, requestId | 201 id | Cart | live/server.js:80 |
| GET /api/orders/:id | Desk or active paired rider | role | status, trail, events, simulation | Track and Rider | live/server.js:85 |
| POST /api/orders/:id/status | Kitchen or rider | status, name as rider, code | id, status | Handoffs | live/server.js:92 |
| POST /api/orders/:id/location | Rider | GPS | status | Real GPS | live/server.js:102 |
| POST /api/orders/:id/simulate | Desk driver | scale, stop | estimated or stopped | Simulator | live/server.js:116 |
| GET /api/route | Desk or active paired rider | order, role | meters, seconds, path, estimated | Trip | live/server.js:151 |
| GET /api/ops/summary | Desk | — | counts, active, pings, cache, sockets | Fleet | live/server.js:158 |
| GET /api/geocode | Desk | q or lat,lng | place array | Pin search | live/server.js:164 |
| GET /open/:role/:key | Private test link | role and key | role cookie, redirect | Field entry | scripts/mobile-test.js:101 |
| POST /ride-login | Test rider cookie | — | user and session | Field rider | scripts/mobile-test.js:116 |
| GET /field/state | Test desk cookie | — | order and rider state | Field desk | scripts/mobile-test.js:132 |
| POST /field/send | Test desk cookie | pickup and drop pins | test order | Field desk | scripts/mobile-test.js:151 |
| POST /field/refresh | Test desk cookie | — | updated flag | Field desk | scripts/mobile-test.js:183 |

Practice HTML entries are /, /track, /restaurant, /driver and /ops at `live/server.js:188`. The field tool serves /desk and /rider and forwards a subset of the primary APIs after role gating (`scripts/mobile-test.js:112–130`). It does not introduce a second implementation of those forwarded handlers. Socket.IO event rooms and SPA/static asset delivery are separate from the REST count.

## Consistency and service limits

- Offer and order acquisition use conditional writes plus the active-rider unique index. The subsequent partner write and credit are separate (CN-BE-002). Offer expiry and renewal need explicit policy (CN-BE-005).
- Admin queries can page orders and customers. The dispatch summary, dashboard histories, PDF and payments can read every matching row (CN-PERF-001). Separate high-frequency status from ledger/history workloads.
- Authentication, identity documents, orders, uploads, geocoding and refunds have different validators. Keep field whitelists and centralize service-area, merchant state, identity updates and error envelopes. Profile update hooks and awaited SMTP are particular consistency boundaries.
- The Vercel adapter awaits connection initialization except on liveness and never invokes createServer. Review [deployment](DEPLOYMENT_AUDIT.md) and [performance](PERFORMANCE_BASELINE.md) for actual samples. No write-latency tests were performed against the website.

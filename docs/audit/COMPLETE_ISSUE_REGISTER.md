# Complete issue register

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

**38 items.** P0 · 1 / P1 · 14 / P2 · 20 / P3 · 3. Counts include operational blockers, missing features and conditional engineering risks. They are not a count of exploited vulnerabilities. Evidence is scoped per item.

P0 means the observed failure stops the primary business flow. P1 is a major workflow, data, release or safety gate. P2 means partial functionality, significant degradation or a conditional control gap. P3 is a narrower usability or maintenance problem. Complexity is relative engineering effort. S is a focused change, M spans layers or a provider, L needs migration, cross-service recovery or several coordinated steps. M01–M17 refer to the [owner checklist](MANUAL_ACTIONS_REQUIRED.md). Database B denotes only the database named by the local runtime file. C denotes the separately configured fresh profile.

| ID | Priority | Module | Finding | Evidence level |
| --- | --- | --- | --- | --- |
| CN-DEP-001 | P0 | Storefront | Customers cannot start a new order | Observed public, cause open |
| CN-DB-001 | P1 | Atlas | Order links and delivery history need reconciliation | Aggregate B only |
| CN-DB-002 | P1 | Rider and restaurant | Operators do not line up with profiles | Aggregate B only |
| CN-DB-003 | P1 | Startup | Development can seed a configured remote database | Confirmed code, no seed run |
| CN-SEC-001 | P1 | Identity | Missing stable data configuration | Local and B confirmed, production unknown |
| CN-SEC-002 | P1 | Identity writes | Profile updates bypass document protection | Confirmed code path, impact conditional |
| CN-SEC-003 | P1 | Abuse controls | Rate limiting degrades on store failure | Confirmed behavior in code, production store unknown |
| CN-BE-001 | P1 | Merchant lifecycle | Different availability rules across endpoints | Confirmed divergence, affected production data unknown |
| CN-BE-002 | P1 | Dispatch and earnings | Partial writes can strand assignments or payouts | Potential failure, no loss observed |
| CN-BE-003 | P1 | Data integrity | Hard deletion has no relationship checks | Confirmed design, data causality unknown |
| CN-MAP-001 | P1 | Guest tracking | Guest detailed directions reject the browser proof | Confirmed default code mismatch, no live guest order |
| CN-FE-001 | P1 | Rider | Manual location fallback cannot work | Confirmed code mismatch |
| CN-DEP-002 | P1 | Release integrity | Tracked edits depend on untracked modules | Git verified |
| CN-DEP-003 | P1 | Recovery | No verified rollback or restore point available to this review | Evidence gap, backup absence unproven |
| CN-PAY-001 | P1 | Payments | Live payment configuration remains unverified | Local configuration confirmed, live blocked |
| CN-MAP-002 | P2 | Address | Kethanur search is ambiguous | Observed public geocode |
| CN-MAP-003 | P2 | Validation | Search and checkout use different service areas | Confirmed constants |
| CN-MAP-004 | P2 | Routing | Mode labels overstate the default provider | Source and local settings |
| CN-MAP-005 | P2 | Directions | Timing and cancellation disagree | Confirmed budgets, field incidence unknown |
| CN-DB-004 | P2 | Indexes | Schema and observed Atlas indexes diverge | Atlas metadata |
| CN-BE-004 | P2 | Merchant operations | Async failures may escape the error response | Source risk |
| CN-BE-005 | P2 | Offer renewal | Expired offers can leave a quiet queue | Code path confirmed, impact conditional |
| CN-BE-006 | P2 | Realtime | Socket connection failures lack shared polling fallback | Source confirmed, outage not injected |
| CN-PERF-001 | P2 | Dispatch | Unbounded work during frequent refreshes | Confirmed query structure, no load test |
| CN-PERF-002 | P2 | Frontend | Production mobile LCP needs improvement | Measured sample |
| CN-FE-002 | P2 | Customer | Restaurant browse and mixed cart mismatch | Source confirmed |
| CN-FE-003 | P2 | Customer | Cancellation and reviews have no customer controls | Source inventory |
| CN-FE-004 | P2 | Account | Recovery and credential maintenance missing in the UI | Source inventory |
| CN-FE-005 | P2 | Support | Contact form reports success without delivery | Confirmed code |
| CN-FE-006 | P2 | Administration | First page only and hidden audit view | Confirmed wiring |
| CN-FE-007 | P2 | Store configuration | Promotions and categories are static | Code confirmed, specific invalid offer unverified |
| CN-SEC-004 | P2 | Data minimization | Admin responses carry more fields than the masked customer view | Confirmed admin-only scope |
| CN-SEC-005 | P2 | Credential hygiene | Previously shared map credential needs review | Disclosure known, abuse unknown |
| CN-SEC-006 | P2 | Session consistency | Refresh rotation is read then save | Potential race, not reproduced |
| CN-FE-008 | P2 | Operator feedback | Rejected requests can be silent | Confirmed paths |
| CN-FE-009 | P3 | Accessibility | Order history card lacks keyboard semantics | Code confirmed |
| CN-FE-010 | P3 | Store links | Placeholder help and legal destinations | Source confirmed |
| CN-PERF-003 | P3 | Client maintenance | Overlapping timers add repeat work | Source confirmed, no measured leak |

## Evidence and repair decisions

### CN-DEP-001 · P0 · Customers cannot start a new order

Storefront · Observed public, cause open · Complexity L  
`src/App.jsx:93–121,595–604` · `routes/dishRoutes.js:8–37` · `routes/restaurantRoutes.js:35–41`

Public browser GETs returned 0 dishes at 390 and 1366 px. Both pages showed the empty state. Public restaurants also returned 0.

- **Cause or working hypothesis** — No public inventory. Binding, contents, approval and stock remain competing explanations.
- **Impact** — All normal new storefront orders blocked in this sample.
- **Proposed repair and check** — Verify the authoritative database, release SHA, approval, stock and pickup readiness before any data change. Require public menu and preview order smoke tests.
- **Dependencies and owner input** — M01–04, M17

### CN-DB-001 · P1 · Order links and delivery history need reconciliation

Atlas · Aggregate B only · Complexity L  
`models/Order.js:43–56` · `services/dispatch.js:9–15,53` · `services/delivery.js:115–120`

B has 8 orders. Three reference missing restaurants, six reference missing users and two lack kitchen IDs. One delivered record lacks OTP verification time.

- **Cause or working hypothesis** — Historical, seed or deleted references possible. Counts can overlap.
- **Impact** — Some orders cannot dispatch or be located by account. Historical verification is incomplete.
- **Proposed repair and check** — Inventory separately by origin. Archive or repair only approved mappings after a restore test. Never fabricate OTP proof.
- **Dependencies and owner input** — M01, M03

### CN-DB-002 · P1 · Operators do not line up with profiles

Rider and restaurant · Aggregate B only · Complexity L  
`models/User.js:23–29` · `services/dispatch.js:24–37` · `routes/deliveryRoutes.js:46–57`

B contains 7 rider profiles, zero delivery users, 4 dangling rider user links and 3 missing ones. Two restaurant owner links are dangling and two absent.

- **Cause or working hypothesis** — Unlinked historical profiles. User provisioning is separate.
- **Impact** — A map marker or rider document cannot establish an approved login.
- **Proposed repair and check** — Reconcile owner accounts and operator links. Verify one approved operator per test branch and working rider sessions.
- **Dependencies and owner input** — M01, M03, M07

### CN-DB-003 · P1 · Development can seed a configured remote database

Startup · Confirmed code, no seed run · Complexity M  
`server.js:129–149` · `config/db.js:19–24` · `seed.js:268–275,322–349`

Non-production ensureReady calls seedDatabase after connecting. Local MONGO_URI is Atlas with write rights.

- **Cause or working hypothesis** — Startup couples HTTP readiness to sample inserts and an update.
- **Impact** — Accidental catalog or order changes when using the wrong connection.
- **Proposed repair and check** — Remove automatic sample writes from ordinary startup. Require an explicitly isolated target for fixtures. Test that startup writes nothing.
- **Dependencies and owner input** — M01, M03, M17

### CN-SEC-001 · P1 · Missing stable data configuration

Identity · Local and B confirmed, production unknown · Complexity L  
`models/User.js:12,77–96` · `services/crypto.js:8–32,77–88`

No data encryption or lookup key in local runtime files. B shows 0 of 3 email fields with the encryption format. Blind-index fallback is process-random.

- **Cause or working hypothesis** — Save encryption is conditional. Lookup material can change on restart.
- **Impact** — Plaintext identity storage or inconsistent indexed lookup. Historical encrypted records need their original key.
- **Proposed repair and check** — Validate keys at startup, retain old material and plan a verified versioned migration before rollout. Test across restarts.
- **Dependencies and owner input** — M03–04

### CN-SEC-002 · P1 · Profile updates bypass document protection

Identity writes · Confirmed code path, impact conditional · Complexity M  
`routes/customerRoutes.js:21–38` · `routes/deliveryRoutes.js:86–96` · `models/User.js:77–96,124–128`

Profile writes use query updates. Query middleware rewrites filters only. Encryption and phone indexing run on document save.

- **Cause or working hypothesis** — Write paths are inconsistent.
- **Impact** — New values may be stored in the clear or become inconsistent with lookup indexes even when keys are configured.
- **Proposed repair and check** — Use one normalization and protected write service. Test edits, clearing and lookup after restart using synthetic records.
- **Dependencies and owner input** — M04

### CN-SEC-003 · P1 · Rate limiting degrades on store failure

Abuse controls · Confirmed behavior in code, production store unknown · Complexity M  
`middleware/security.js:54–85,109–131`

Absent Redis settings use the process store. On shared-store exceptions increment returns one hit.

- **Cause or working hypothesis** — Failure path does not accumulate hits across requests.
- **Impact** — Login and API protections can weaken on outages or many instances.
- **Proposed repair and check** — Use a bounded local fallback plus monitoring and explicit sensitive-route outage policy. Test a simulated outage.
- **Dependencies and owner input** — M13 for shared service

### CN-BE-001 · P1 · Different availability rules across endpoints

Merchant lifecycle · Confirmed divergence, affected production data unknown · Complexity M  
`routes/restaurantRoutes.js:35–39,273–279` · `services/checkout.js:66–71` · `routes/dishRoutes.js:8–36` · `routes/adminRoutes.js:514–517`

Browse excludes suspended or rejected kitchens. Checkout uses approval and open flags. Dish listing checks stock. Operations gate lacks a suspended check and a missing-document check.

- **Cause or working hypothesis** — Independent flags and repeated eligibility logic.
- **Impact** — An inconsistent merchant state may leave food visible or orderable after suspension.
- **Proposed repair and check** — Centralize eligibility. Test open, pending, rejected, suspended, archived and missing kitchens across all four roles.
- **Dependencies and owner input** — M01 policy

### CN-BE-002 · P1 · Partial writes can strand assignments or payouts

Dispatch and earnings · Potential failure, no loss observed · Complexity L  
`services/dispatch.js:87–114` · `routes/deliveryRoutes.js:283–298`

Order and rider balance or status are separate writes. Final update can succeed before rider update fails.

- **Cause or working hypothesis** — No atomic grouping or durable reconciliation in these paths.
- **Impact** — A retry may find a completed order while the rider stays busy or unpaid.
- **Proposed repair and check** — Use an idempotent per-order ledger and transactional updates or a recoverable outbox. Inject isolated failures between writes.
- **Dependencies and owner input** — M03 before data work

### CN-BE-003 · P1 · Hard deletion has no relationship checks

Data integrity · Confirmed design, data causality unknown · Complexity M  
`routes/adminRoutes.js:503–526` · `src/components/AdminPanel.jsx:885,964,1089,1139`

Generic delete calls findByIdAndDelete. Listed buttons immediately request removal. Existing references are not checked.

- **Cause or working hypothesis** — One generic operation handles both catalog rows and active identities.
- **Impact** — Orders can outlive their operators. Current B inconsistencies do not prove this caused them.
- **Proposed repair and check** — Archive entities, reject active dependencies, require confirmation and record the reason. Test against active assignments.
- **Dependencies and owner input** — M03, owner retention policy

### CN-MAP-001 · P1 · Guest detailed directions reject the browser proof

Guest tracking · Confirmed default code mismatch, no live guest order · Complexity M  
`services/orderResponse.js:6–13` · `src/api.js:69–70,163–165` · `routes/mapRoutes.js:110–119` · `services/delivery.js:51–56`

Browser guest gets an HTTP-only order cookie. The route gate first requires a separate header. The UI reads legacy local storage and has no writer for that proof.

- **Cause or working hypothesis** — Two incompatible guest transport contracts.
- **Impact** — Normal cookie-only guests can track the order but may get 401 for detailed open directions.
- **Proposed repair and check** — Use the same owner check for routing and tracking. Preserve the server-chosen endpoints. Cover cookie-only browser and unrelated order tests.
- **Dependencies and owner input** — None

### CN-FE-001 · P1 · Manual location fallback cannot work

Rider · Confirmed code mismatch · Complexity M  
`src/components/DeliveryDashboard.jsx:354–372` · `src/components/EntranceMap.jsx:593–594` · `src/api.js:38–161` · `routes/deliveryRoutes.js:107–125`

Handler looks for lat and lng, receives coordinates and latitude/longitude, calls an undefined api.patch, supplies status instead of online and discards errors.

- **Cause or working hypothesis** — Picker, API and online contract differ.
- **Impact** — Rider can get stuck when GPS fails.
- **Proposed repair and check** — Offer an explicit map preview and GPS recovery path. Never present a manual point as a verified GPS fix. Test denied permission and recovery.
- **Dependencies and owner input** — M12 for field QA

### CN-DEP-002 · P1 · Tracked edits depend on untracked modules

Release integrity · Git verified · Complexity S  
`routes/deliveryRoutes.js:104,153–156` · `src/navigation/useRiderLocation.js:2` · `package.json:10–19`

18 tracked edits and 43 untracked files before this audit. New telemetry, breadcrumb, tracking components and live project are untracked.

- **Cause or working hypothesis** — Current build includes working-tree files absent from HEAD.
- **Impact** — Shipping only the tracked diff can break imports. Production parity unproven.
- **Proposed repair and check** — Review previous work, include intended dependencies together and build a clean checkout in a reviewed branch.
- **Dependencies and owner input** — M06

### CN-DEP-003 · P1 · No verified rollback or restore point available to this review

Recovery · Evidence gap, backup absence unproven · Complexity M  
`scripts/backup.js:12–46,70–78` · `.gitignore:30–39`

No repository backup archive or local backup settings found. Vercel metadata denied. Atlas control-plane snapshots unavailable.

- **Cause or working hypothesis** — Recovery capability and key custody unconfirmed.
- **Impact** — Data-changing work has no demonstrated recovery point.
- **Proposed repair and check** — Obtain recovery evidence and rehearse restoration to an isolated destination. Identify compatible application rollback.
- **Dependencies and owner input** — M02–04

### CN-PAY-001 · P1 · Live payment configuration remains unverified

Payments · Local configuration confirmed, live blocked · Complexity M  
`services/payments.js:86–103` · `routes/razorpayRoutes.js:27–40` · `services/refunds.js:21–33`

Local keys have test prefix, webhook secret absent. Production start explicitly checks for the secret. Tests used a substitute gateway.

- **Cause or working hypothesis** — Production and preview settings cannot be inferred from local files.
- **Impact** — Taking real payments without a verified callback and refund path is unsafe.
- **Proposed repair and check** — Keep live collection gated. Verify signed test capture, retry and full refund reconciliation on preview first.
- **Dependencies and owner input** — M02, M08, M17

### CN-MAP-002 · P2 · Kethanur search is ambiguous

Address · Observed public geocode · Complexity M  
`services/geocoding.js:123–166,250–257` · `src/components/EntranceMap.jsx:556–575`

The first unqualified result lacked the target district and Palladam. The second matched. Qualifying the search produced one matching result.

- **Cause or working hypothesis** — Name-only ranking lacks the intended local context.
- **Impact** — A plausible wrong pin may survive if selected without checking.
- **Proposed repair and check** — Show district, taluk and postcode inline. Prefer explicit location context and require confirmation of the entrance.
- **Dependencies and owner input** — M12

### CN-MAP-003 · P2 · Search and checkout use different service areas

Validation · Confirmed constants · Complexity M  
`src/navigation/openRouting.js:14–17` · `services/restaurantValidation.js:14–19` · `services/delivery.js:71–90` · `services/geocoding.js:20–31`

Search and kitchen bounds start at longitude 76.2 and end at latitude 13.65. Checkout uses 76.1 and 13.6. State may be omitted.

- **Cause or working hypothesis** — Separate rectangular approximations.
- **Impact** — A selected location can be refused later or fall outside intended service.
- **Proposed repair and check** — Adopt one validated boundary and serviceability rule with edge and district fixtures.
- **Dependencies and owner input** — M12

### CN-MAP-004 · P2 · Mode labels overstate the default provider

Routing · Source and local settings · Complexity M  
`src/components/OrderNavigation.jsx:14–17,313,337–350` · `routes/mapRoutes.js:131–150`

UI names Valhalla on open maps. With no override the server uses OSRM and maps motor_scooter to driving.

- **Cause or working hypothesis** — Provider choice and profile capabilities are not returned to the label.
- **Impact** — Riders can interpret generic car estimates as two-wheeler guidance.
- **Proposed repair and check** — Display provider and supported modes from actual results. Verify each mode and road restriction on the selected service.
- **Dependencies and owner input** — M12

### CN-MAP-005 · P2 · Timing and cancellation disagree

Directions · Confirmed budgets, field incidence unknown · Complexity M  
`src/navigation/useDirections.js:94–106` · `src/navigation/openRouting.js:120–131` · `src/api.js:3–16,69` · `routes/mapRoutes.js:150–161`

UI gives up at 20 s. Axios waits 25 s. OSRM can take two 15 s attempts plus retry delay. Proxy call omits AbortSignal.

- **Cause or working hypothesis** — Only the direct external request receives the abort signal.
- **Impact** — Old work continues after timeout and consumes capacity.
- **Proposed repair and check** — Propagate cancellation, cap the whole retry budget, keep last valid route and mark stale guidance.
- **Dependencies and owner input** — None

### CN-DB-004 · P2 · Schema and observed Atlas indexes diverge

Indexes · Atlas metadata · Complexity M  
`models/User.js:40–61` · `models/Breadcrumb.js:1–11` · `routes/orderRoutes.js:39–50`

B emailHash index is not unique. C lacks the emailHash and phoneHash indexes declared in code. No breadcrumb collection seen in B or C.

- **Cause or working hypothesis** — Schema rollout or datasets differ. Empty collection creation may be pending.
- **Impact** — Integrity enforcement and query plans can vary by target.
- **Proposed repair and check** — Compare index definitions on the approved database, audit collisions and verify TTL before adoption. Avoid blanket syncIndexes.
- **Dependencies and owner input** — M01, M03–04

### CN-BE-004 · P2 · Async failures may escape the error response

Merchant operations · Source risk · Complexity S  
`routes/restaurantRoutes.js:273–279` · `services/delivery.js:15–22`

Async approval middleware awaits Mongo outside the local handler wrapper or try/catch under Express 4.

- **Cause or working hypothesis** — No explicit error forwarding on rejection.
- **Impact** — Database failure can leave a pending request or unhandled rejection.
- **Proposed repair and check** — Apply the existing handler consistently and test a rejected lookup.
- **Dependencies and owner input** — None

### CN-BE-005 · P2 · Expired offers can leave a quiet queue

Offer renewal · Code path confirmed, impact conditional · Complexity M  
`services/dispatch.js:48–65,107–115` · `models/Dispatch.js:17–19`

Existing expired offers are skipped for a rider and round. Release increments the round. No timed renewal found for an unclaimed order.

- **Cause or working hypothesis** — Offer creation is demand driven.
- **Impact** — If all nearby riders time out, a new rider or admin action may be needed.
- **Proposed repair and check** — Define bounded renewal, explicit decline policy and alert thresholds. Verify no duplicate assignment.
- **Dependencies and owner input** — Operations decision

### CN-BE-006 · P2 · Socket connection failures lack shared polling fallback

Realtime · Source confirmed, outage not injected · Complexity M  
`src/useDeliveryEvents.js:34–65,72–85` · `src/components/RestaurantDashboard.jsx:91–96` · `api/index.js:3–10`

Import failure sets fallback polling. Connection errors after successful import have no fallback timer in this branch. The Vercel entry has no attach call.

- **Cause or working hypothesis** — Transport selection depends on build settings and hostname.
- **Impact** — Some dashboards can remain stale if a configured socket host is unreachable.
- **Proposed repair and check** — Start polling on disconnect, stop it on connection and reconcile on visibility changes.
- **Dependencies and owner input** — M13 optional

### CN-PERF-001 · P2 · Unbounded work during frequent refreshes

Dispatch · Confirmed query structure, no load test · Complexity L  
`routes/adminRoutes.js:200–225,303–305,354–356` · `routes/deliveryRoutes.js:63–83` · `routes/restaurantRoutes.js:136–146,328–330`

Dispatch loads every delivered order and filters history by rider. Rider and restaurant dashboards load full histories. PDF and payment lists are unbounded.

- **Cause or working hypothesis** — Live views and historical reports share full collection reads.
- **Impact** — Request cost grows with both orders and riders.
- **Proposed repair and check** — Project required fields, group in the database, batch stats and paginate history. Compare explain plans on a representative fixture.
- **Dependencies and owner input** — M17

### CN-PERF-002 · P2 · Production mobile LCP needs improvement

Frontend · Measured sample · Complexity M  
`src/App.jsx:449–464` · `index.html:1–25` · `vite.config.js:5–9`

Single mobile Lighthouse LCP 3.94 s with empty inventory. Largest local lazy MapLibre chunk 1045545 bytes.

- **Cause or working hypothesis** — Lighthouse flagged image delivery, render blocking and unused JavaScript. Lazy map cost is a separate interaction concern.
- **Impact** — Initial content and first navigation may feel slow.
- **Proposed repair and check** — Trace LCP request discovery. Profile the first map open separately. Repeat with realistic inventory.
- **Dependencies and owner input** — M17

### CN-FE-002 · P2 · Restaurant browse and mixed cart mismatch

Customer · Source confirmed · Complexity M  
`src/api.js:79–80` · `src/App.jsx:93–121,135–154` · `services/checkout.js:23–28`

Two restaurant read methods have no current storefront caller. Cart can combine kitchens until checkout rejects the combination.

- **Cause or working hypothesis** — Dish-centric UI has no kitchen boundary.
- **Impact** — Customers can build an unfulfillable basket.
- **Proposed repair and check** — Expose restaurant selection, stock state and a replace-cart confirmation before mixing.
- **Dependencies and owner input** — None

### CN-FE-003 · P2 · Cancellation and reviews have no customer controls

Customer · Source inventory · Complexity M  
`src/api.js:71,76` · `routes/customerRoutes.js:87–101,113–135` · `src/components/OrdersModal.jsx:284–334`

Client methods and routes exist. No storefront call sites found.

- **Cause or working hypothesis** — Order UI only displays history and tracking actions here.
- **Impact** — Customers cannot use the eligible cancel or review path through the normal UI.
- **Proposed repair and check** — Add state-aware controls, confirmation and refund status. Bind reviews to delivered purchases.
- **Dependencies and owner input** — Refund policy

### CN-FE-004 · P2 · Recovery and credential maintenance missing in the UI

Account · Source inventory · Complexity M  
`routes/authRoutes.js:234–304` · `src/api.js:38–161` · `src/components/AuthModal.jsx:82–110`

Change, forgot, reset and refresh endpoints lack matching primary browser methods.

- **Cause or working hypothesis** — Backend work is not wired to the browser.
- **Impact** — Password recovery and session renewal are incomplete for users.
- **Proposed repair and check** — Build reset, change and controlled renewal flows. Cover expiry, concurrent tabs and revocation.
- **Dependencies and owner input** — M07

### CN-FE-005 · P2 · Contact form reports success without delivery

Support · Confirmed code · Complexity S  
`src/components/ContactModal.jsx:12–19,33–38`

Submission toggles local sent state and schedules a timer. No request or outbox.

- **Cause or working hypothesis** — Placeholder success UI.
- **Impact** — Support requests may be lost.
- **Proposed repair and check** — Use a monitored destination with receipt and retry or clearly disable submission.
- **Dependencies and owner input** — Owner support destination

### CN-FE-006 · P2 · First page only and hidden audit view

Administration · Confirmed wiring · Complexity M  
`src/components/AdminPanel.jsx:117–134,654` · `src/api.js:138–144` · `routes/adminRoutes.js:139–158,191–193,395–401`

Orders and customers default to 100. Panel sends no page and customer API wrapper accepts no params. No security feed caller.

- **Cause or working hypothesis** — Pagination, search and audit API support exceed the UI.
- **Impact** — Older records are difficult to reach and review.
- **Proposed repair and check** — Expose page controls, scoped search and audit event viewer with masked defaults.
- **Dependencies and owner input** — None

### CN-FE-007 · P2 · Promotions and categories are static

Store configuration · Code confirmed, specific invalid offer unverified · Complexity M  
`src/components/OffersModal.jsx:4–24` · `src/App.jsx:24–34,553–558` · `services/checkout.js:47–57`

Storefront literals are separate from admin-managed collections.

- **Cause or working hypothesis** — No public active-category or coupon feed found.
- **Impact** — Outdated offers or missing categories may frustrate checkout.
- **Proposed repair and check** — Publish safe active catalog metadata and test expiry boundaries.
- **Dependencies and owner input** — Merchandising decision

### CN-SEC-004 · P2 · Admin responses carry more fields than the masked customer view

Data minimization · Confirmed admin-only scope · Complexity M  
`routes/adminRoutes.js:83,121,155–158,471–475,521–524` · `models/Order.js:128–131`

Admin list queries return full default documents. Pickup PIN is selected by default. Rider CRUD reads have no sensitive projection.

- **Cause or working hypothesis** — Different views use different projections.
- **Impact** — Authorized personnel receive unnecessary personal or handoff fields.
- **Proposed repair and check** — Return role-purpose DTOs. Mask lists and require logged, bounded reveal for sensitive details.
- **Dependencies and owner input** — Owner access policy

### CN-SEC-005 · P2 · Previously shared map credential needs review

Credential hygiene · Disclosure known, abuse unknown · Complexity S  
`src/utils/googleMapsLoader.js:10` · `.gitignore:4–10`

A Maps key appeared in prior user material. No value is reproduced. Restrictions and current key identity unknown.

- **Cause or working hypothesis** — Browser credentials require domain and API restrictions.
- **Impact** — Unintended usage or billing exposure if unrestricted.
- **Proposed repair and check** — Check usage and restrictions, stage replacement if still active and retire the shared key.
- **Dependencies and owner input** — M10

### CN-SEC-006 · P2 · Refresh rotation is read then save

Session consistency · Potential race, not reproduced · Complexity M  
`routes/authRoutes.js:41–66` · `models/Session.js:1–12`

The refresh hash is selected and later overwritten on the document. Sequential replay tests passed.

- **Cause or working hypothesis** — No single conditional write shown for competing refresh operations.
- **Impact** — Simultaneous legitimate refreshes can give inconsistent session state.
- **Proposed repair and check** — Use atomic rotation, expiry alignment and a concurrency regression in isolated tests.
- **Dependencies and owner input** — None

### CN-FE-008 · P2 · Rejected requests can be silent

Operator feedback · Confirmed paths · Complexity S  
`src/components/RestaurantDashboard.jsx:285–290,354` · `src/components/ProfileModal.jsx:185` · `src/components/AdminPanel.jsx:964`

Accept, reject and several delete actions call then without local failure handling. Ready for pickup does handle failure.

- **Cause or working hypothesis** — Mutation paths have inconsistent error and busy handling.
- **Impact** — Operators may repeat pending actions or assume success.
- **Proposed repair and check** — Add pending state, catch, visible errors and refresh on conflict.
- **Dependencies and owner input** — None

### CN-FE-009 · P3 · Order history card lacks keyboard semantics

Accessibility · Code confirmed · Complexity S  
`src/components/OrdersModal.jsx:314–320`

Clickable div has no focus or keyboard handler.

- **Cause or working hypothesis** — Interaction relies on pointer events.
- **Impact** — Keyboard customers cannot open the same tracking detail.
- **Proposed repair and check** — Use a semantic button or link, focus restoration and keyboard tests.
- **Dependencies and owner input** — None

### CN-FE-010 · P3 · Placeholder help and legal destinations

Store links · Source confirmed · Complexity S  
`src/components/Footer.jsx:154–159` · `src/components/Navbar.jsx:104–116`

Terms and Privacy go to example.com. Social controls point at generic networks.

- **Cause or working hypothesis** — Content destinations unfinished.
- **Impact** — Customers cannot inspect actual policies or find the merchant accounts.
- **Proposed repair and check** — Publish reviewed destinations or remove the links until content is ready.
- **Dependencies and owner input** — Owner content

### CN-PERF-003 · P3 · Overlapping timers add repeat work

Client maintenance · Source confirmed, no measured leak · Complexity M  
`src/components/OrdersModal.jsx:60–66,97–118` · `src/components/DeliveryDashboard.jsx:101–104,148–151` · `src/useDeliveryEvents.js:72–85`

Shared polling and screen timers can both fetch the same resources. Rider clock updates each second.

- **Cause or working hypothesis** — Separate event and interval owners.
- **Impact** — Extra requests and renders on long trips.
- **Proposed repair and check** — Deduplicate in-flight queries, pause hidden work and isolate countdown renders. Profile before and after.
- **Dependencies and owner input** — None

# Architecture and order lifecycle

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Runtime boundaries

| Boundary | Implementation | Where state lives |
| --- | --- | --- |
| Public client | src/main.jsx:1–12 mounts BrowserRouter and App. App selects role views, lazy dialogs and the storefront. src/api.js:3–24 uses same-origin Axios with credentials. | React state, theme and basket in local storage, attempt ID in session storage, server session cookies. |
| Node API | server.js:34–122 mounts Express middleware and feature routers. server.js:124–143 creates a Node HTTP server with Socket.IO for the listening process. | MongoDB via Mongoose, server-side sessions, OTP checks, per-instance route cache, optional shared rate counters. |
| Serverless API | vercel.json rewrites /api/* to api/index.js and other pages to the SPA. api/index.js:3–10 calls app directly. | Lazy DB readiness in a warm instance. No call to the listening-server Socket.IO initializer here. |
| Tracking | services/realtime.js:35–55 emits changes to scoped rooms. src/useDeliveryEvents.js:34–85 subscribes or polls. | Authoritative orders, offers and location samples are re-read over the API. A room event contains an event kind. |
| Outside services | OAuth, email, optional SMS and phone sign-in, Cloudinary, Razorpay, OSRM, geocoding, POI and tile providers. | Provider accounts and secrets have separate readiness gates. |
| Practice | live/build.js, live/server.js, live/database.js and live/app.jsx provide a separate four-table SQLite WAL desk. | Restaurant, order, order event and breadcrumb tables. Switchable local roles. Retained practice history. No real payment capture. |
| Field test | scripts/mobile-test.js:101–189 and src/mobileTest.jsx provide a restricted rider and control desk. | Isolated test setup. Different endpoints and lifecycle from the deployed site. |

## Primary application flow

Solid edges represent implemented paths. Dotted edges identify unverified release dependencies or gaps. The public catalog was empty during this audit. All later handoff evidence is from local fixtures.

```mermaid
flowchart TD
  A[Public catalog] -. Empty in both public browsers .-> B[Single kitchen cart]
  B --> C[Pin entrance and confirm address]
  C --> D[Server price and eligibility check]
  D -->|COD| P[Placed]
  D -->|UPI or Card| G[Persist checkout draft and open gateway]
  G -->|Verified capture via callback or webhook| P
  P -->|Owner cancel or kitchen reject| X[Cancelled]
  X -->|Already paid online| Y[Refund pending]
  Y -->|Reconciliation| Z[Refunded or failed]
  P -->|Accept and prepare| K[Preparing]
  K -->|Ready and pickup PIN created| Q[Out for Delivery / Pending Assignment]
  Q --> O[Fresh available riders in pickup radius]
  O -->|Timed self-accept or admin assignment| R[Order Accepted]
  O -. All offers expired .-> W[Renewal or admin review needed]
  R -->|Start pickup navigation| S[Going to Restaurant]
  S -->|95 m geofence or manual arrival| T[Reached Restaurant]
  T -->|Valid kitchen PIN| U[Order Picked Up]
  R -->|Release before pickup| Q
  U -->|Start delivery with confirmed pin| V[On the Way]
  V -->|Fresh delivery GPS| F[Owner tracking and trail]
  V -->|Within 180 m| N[ARRIVING timeline notification]
  V -->|Manual arrival| H[Arrived at Customer]
  H -->|Customer OTP| I[OTP Verified]
  I -->|Paid online or cash confirmed| J[Delivered]
  J --> L[Rider balance and availability update]
  J --> M[Owner delivery replay within retention]
  J -. Separate writes .-> AA[Reconciliation needed after a partial failure]
  AD[Admin monitoring] --> Q
  AD --> F
  F -. Guest header mismatch .-> GG[Detailed guest road directions]
```

## State and responsibility

1. **Customer** — `src/App.jsx:93–155` loads and adjusts dish quantities. `src/components/CartDrawer.jsx:59–116` calculates a display price, binds an attempt to the payload and waits for a confirmed pin. `services/checkout.js:10–73` reloads the menu, checks stock, requires one restaurant, verifies pickup and recalculates the price. The restaurant and location snapshot are persisted at `services/payments.js:46–60`. Price, kitchen and pin should be checked together.
2. **Payment** — `services/payments.js:65–157` uses checkout IDs, digests, gateway order leases, proof checks and unique indexes. Duplicate COD submissions and mock captures were tested. Post-commit retries and signed events can converge on an existing order. A captured payment still depends on the configured gateway and persisted draft.
3. **Restaurant** — `routes/restaurantRoutes.js:328–350` scopes incoming orders and handoffs. `services/delivery.js:109–136` accepts only the expected current state. Accept and Prepare is one UI action with two timeline events. Ready sets the top-level Out for Delivery status before any rider starts customer travel. Paid cancellation triggers refund reconciliation. Customers have an API cancellation path only while Placed.
4. **Rider** — `services/dispatch.js:8–115` finds fresh available riders relative to the pickup, creates timed offers on eligible reads and guards claims. Admin assignment bypasses the offer requirement but still checks assignment eligibility. Release before pickup increments the round. `routes/deliveryRoutes.js:121–160,206–299` handles GPS, proximity, ordered transitions and handoffs. OTP verification and COD collection remain separate.
5. **Customer visibility** — `services/delivery.js:32–57` and `routes/orderRoutes.js:39–50` authorize tracking, redact private fields and separately select delivery-only history. The restaurant receives pickup approach data while eligible. A guest on another device has no automatic order proof.
6. **Admin** — `routes/adminRoutes.js:15,139–256` guards admin endpoints, pages orders, rejects direct payment overrides, monitors active assignments and supports issue resolution and earnings adjustments. Order, payment, rider and audit views have different projections.

## Billing and operational meaning

- The UI and server both calculate a discounted subtotal, apply ₹40 delivery below ₹499 and zero at or above ₹499, then add rounded 5% tax on the discounted subtotal. For a synthetic ₹498 basket with no discount the total is ₹563. At ₹499 it is ₹524. This difference follows the documented code path. Confirm it matches the intended offer before changing prices. See `src/components/CartDrawer.jsx:59–77` and `services/checkout.js:49–64`.
- The restaurant dashboard sums the full order totals for paid, non-cancelled orders in that kitchen. Admin aggregates the same condition across orders. That figure includes order charges and cannot establish the kitchen's net settlement. See `routes/restaurantRoutes.js:136–151` and `routes/adminRoutes.js:18–45`. Verify separately against tax, rider pay and refunds.
- A rider's pickup OTP can be refreshed by the linked restaurant before handoff, resetting the attempt count. An old code can then fail even for the correct order. Verify the current order and latest kitchen code. Customer delivery OTP and pickup OTP are distinct. See `routes/restaurantRoutes.js:342–350`. No historical failure was tied to a particular cause in this phase.

## Failure boundaries to test in Phase 02

Concurrent self-accept, replay of the same checkout, invalid codes, simulated GPS pause and route recovery have fixture support. Unverified cases include a dropped connection after order commit and before payout, all riders timing out, socket failure after a successful module import, restart during payment reconciliation and long-running background phone use. See CN-BE-002, CN-BE-005, CN-BE-006 and CN-MAP-001.

The simulator compresses this into nine milestones and can generate synthetic travel. Its automatically advanced delivery leg, simulated OTPs and full replay must be assessed separately from the production schema. The simulator's order count contributes nothing to the public storefront.

# CHEFNAVI delivery upgrade

This change extends the existing store, partner portal and admin panel. [Delivery operations](DELIVERY_NAVIGATION.md) covers setup, the rider workflow, data recovery and provider configuration. [Environment template](.env.example) contains names and development defaults only.

## What was failing and what changed

| Area | Finding | Current behavior |
| --- | --- | --- |
| Registration | Email verification could create the partner account before the registration form was submitted. | A role-specific verification record authorizes registration. A rider can sign in after approval. Rejected applications remain archived. |
| Discovery | A missing GPS fix or restaurant pin could lead to misleading offers. Client distance checks were insufficient for assignment. | Online status requires a recent device fix. MongoDB queries use pickup distance, the current radius and eligibility filters. Self-accept and admin assignment recheck on the server. |
| Competing riders | An offer could remain visible to a second rider after acceptance. | The order update claims a single rider. The other recipients get a refresh event. A unique active-rider index guards concurrent claims for different orders. |
| Checkout | Address text could reach an order without usable coordinates. Cart promo totals could disagree with the amount due. | The customer confirms an entrance on a map before checkout. The server validates the snapshot. The cart, payment order and final order use the same coupon and total calculation. |
| Old orders | An area name alone cannot identify a building. | Existing pins take priority. The recovery script requires one exact match on house, street, city and postal code. Otherwise the owner or admin must confirm the point. The kitchen supplies its own pickup pin. |
| Pickup OTP | Separate restaurant and customer handoffs were easy to confuse. Old and refreshed codes could become inconsistent across screens. | Only the assigned rider can submit a code for the current stage and order. The kitchen can create or refresh a pickup code before collection. After collection its control disappears. The historical screenshot alone cannot establish which code the server had when that request failed. |
| Navigation | A missing destination or rejected map request left Start unavailable. Rerouting could stall after a GPS detour. | A valid offer has both endpoints. Start uses the actual route and GPS fix. Pickup confirmation loads customer directions. Loss of signal, provider errors and unconfirmed legacy destinations have recovery actions. |
| Customer privacy | A tracking number was insufficient proof of ownership. | A signed-in owner or the original guest device can track the order. Rider GPS appears during the final leg and disappears on completion. Guests use a per-order token and polling. Authenticated dashboards use Socket.IO plus refresh. |
| Delivery and pay | Status changes could skip OTP or payment. | A customer-visible delivery code is derived from a server secret and a random order nonce. Five failed attempts or 30 minutes require replacement. Completion requires verification and payment. COD requires cash confirmation. |

## Verification matrix

On 18 December 2026, `npm test` reported **16 passed, 0 failed, 0 skipped** across the grouped scenarios below. `npm run lint`, `npm run build` and `git diff --check` passed. The local storefront and Socket.IO handshake returned HTTP 200, and the proxied health endpoint returned `ok`. No uncaught page exceptions were recorded in the browser flow. The test includes a desktop customer tracking view alongside the mobile rider.

The test numbers follow the requested scenarios. [API tests](tests/delivery.test.js) run the Express app, MongoDB geospatial queries and Socket.IO against temporary data. [Browser tests](tests/browser.test.js) start Vite and Chrome. They use a simulated Coimbatore GPS position with real road routing and separate rider and customer browser contexts. [Fixtures](tests/fixture.js) insert a test email challenge and perform the actual registration, verification, approval and login requests. Browser sessions use tokens issued for those test accounts. Tests do not send email or collect money.

| Cases | What the checks cover |
| --- | --- |
| 1–2 | Register, deny login while approval is pending, approve through admin, then obtain the rider token. |
| 3–5 | Deny then grant Chrome geolocation, retry GPS, go online, go offline and reject old or inaccurate samples. |
| 6–9 | Include 5, 15 and 30 km in distance order. Exclude 30.1 km and reject an attempted claim beyond the configured limit. |
| 10–11 | Receive a real socket event, preview a card, decline or expire an offer, and race two accepts. Exactly one returns HTTP 200 and the other returns HTTP 409. |
| 12–14 | Place a COD order via the API, validate the snapshot, reject invalid or unconfirmed coordinates, check ambiguous addresses and customer recovery. Run migration write mode twice against the disposable database only. |
| 15–18 | Render a pickup route, start guidance, check an incorrect pickup code and kitchen refresh, accept the correct code, switch to the customer's road route and start again. |
| 19–21 | Change browser coordinates off the route, wait for a new successful routing request, interrupt and recover GPS, toggle browser connectivity and reconnect an authenticated socket. |
| 22–23 | Exercise wrong codes, lockout, expiry, replacement, reuse prevention and cash confirmation. Take the code from the customer screen, deliver and check earnings, history and the end of customer tracking. |
| 24–25 | Reload during a delivery and resume it. Check the 1400 × 850 desktop and 390 × 844 mobile views including the sheet and the visible Accept action. |
| 26–27 | Check role access, guest token ownership, private order tracking, coupon limits, cancellation, restaurant steps, admin settings, manual assignment, reassignment, issue handling and balance changes. Coverage is limited to these flows. |

## Database changes

- Rider and restaurant documents use GeoJSON `geo`. Each order has a separate `pickupLocation` and `deliveryLocation` with longitude first. All four fields have spherical indexes. The original latitude and longitude fields remain readable.
- The order carries a delivery timeline, active rider lock, dispatch round, address snapshot, OTP verification state, payment identifier, trip distance, payout, completion time and issue log. A sparse unique index prevents reuse of a payment ID.
- Delivery offers record the rider, order, round, payout, deadline and decision. Settings start at 30 km, 30 seconds and ₹60. The payout is a configurable default. The time estimate on an offer uses direct distances, 22 km/h and a five-minute allowance. Navigation and tracking use provider road distances and times.
- The kitchen's existing `Out for Delivery` status represents ready for pickup until the rider actually starts the customer leg. `deliveryStatus` and timeline entries distinguish the intervening stages.
- The read-only check of the configured database reviewed two active orders. Two needed a customer pin and one needed a kitchen pin. No orders were rewritten. Ask the customer or admin to confirm the exact entrance, and the kitchen to save its pickup GPS. A rider should never infer a location from an area name.

## Deployment and remaining checks

1. Choose a route provider. Local testing used OpenStreetMap and Valhalla. Google returned a billing error and a denied route request during setup. The [operations guide](DELIVERY_NAVIGATION.md) describes both configurations. Rotate the previously shared browser key and restrict its origins and API access. Never use a private server secret as a Vite variable.
2. Use persistent MongoDB, HTTPS and a long-running Node process with WebSocket support. Supply stable JWT and OTP secrets. Public demo routing and geocoding can throttle requests and receive the submitted coordinates. Provision services suitable for customer data and expected load. Public Valhalla times exclude traffic.
3. Test email delivery with SMTP, Razorpay capture and refund reconciliation with the merchant account, and a physical phone road trip before launch. No actual SMTP delivery, money transfer, GPS drive, voice output on a phone or extended background tracking was verified. The browser can pause GPS when the device sleeps.
4. Before expanding beyond one server, add shared Socket.IO and rate-limit infrastructure. Monitor payment and payout reconciliation. Completion changes the order and rider balance in separate MongoDB writes. A process failure between them needs reconciliation. For high volume, use a transactional deployment or a durable payout ledger. Admin payment status changes alone do not transfer funds.

## Workspace file inventory

Paths are relative to the existing project. This inventory includes edits already in the workspace when work resumed.

| Group | Files |
| --- | --- |
| Configuration and entry points | `.env.example`, `package.json`, `package-lock.json`, `eslint.config.js`, `vite.config.js`, `config/db.js`, `server.js`, `seed.js` |
| Middleware | `middleware/auth.js`, `middleware/security.js` |
| Models | `models/DeliveryPartner.js`, `models/Dispatch.js`, `models/GeoPoint.js`, `models/Order.js`, `models/Restaurant.js`, `models/User.js` |
| Routes | `routes/adminRoutes.js`, `routes/authRoutes.js`, `routes/customerRoutes.js`, `routes/deliveryRoutes.js`, `routes/mapRoutes.js`, `routes/orderRoutes.js`, `routes/otpRoutes.js`, `routes/razorpayRoutes.js`, `routes/restaurantRoutes.js` |
| Services and recovery | `services/checkout.js`, `services/delivery.js`, `services/dispatch.js`, `services/geocoding.js`, `services/realtime.js`, `scripts/migrate-delivery.js` |
| React application | `src/App.jsx`, `src/api.js`, `src/useDeliveryEvents.js` |
| Inside `src/components/` | `AdminPanel.jsx`, `AuthModal.jsx`, `CartDrawer.jsx`, `DeliveryDashboard.jsx`, `DispatchPanel.jsx`, `LocationPicker.jsx`, `Navbar.jsx`, `OpenRouteMap.jsx`, `OrderNavigation.jsx`, `OrdersModal.jsx`, `PartnerPortalModal.jsx`, `RestaurantDashboard.jsx`, `RideGuidance.jsx`, `RouteMap.jsx`, `delivery.css`, `location.css`, `navigation.css` |
| Inside `src/navigation/` | `openRouting.js`, `routeProgress.js`, `useDirections.js`, `useRiderLocation.js` |
| Tests and documentation | `tests/browser.test.js`, `tests/delivery.test.js`, `tests/fixture.js`, `DELIVERY_NAVIGATION.md`, `DELIVERY_REPORT.md` |

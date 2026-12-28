# DHEERAN checkout and delivery verification

## Test scope

The test read the public branch and menu from the running local ChefNavi site. It verified the link between the selected dish and DHEERAN (CN-9955), then copied only the relevant business and menu fields into a temporary database. All customer, restaurant and rider actions ran against the test server. No real order, payment, payout or OTP message was sent.

## Findings and fixes

- **Checkout.** The cart was tied to a kitchen without a usable pickup point. Selecting a customer pin could never supply this second point. The pickup editor also read different field names from those returned by the map. The editor now extracts the selected coordinates, saves both formats together and verifies the returned point. The server resolves the branch from the dish IDs. A missing entrance makes the menu unavailable for delivery and displays a warning in the kitchen dashboard. Rechecking the cart clears the warning once the kitchen has a valid entrance.
- **Current branch.** All 14 available dishes in the local menu belonged to DHEERAN. Its saved pickup latitude and longitude matched the indexed GeoJSON point. No change to this branch was necessary. THEERAN (CN-5872) is a different restaurant. It and ChefNavi Partner Kitchen (CN-SEED-CF3I) had no pickup pins or active menu items. To enable either, use Admin → Restaurants → Edit → Pin pickup entrance, mark the real handoff door, confirm, check the address and choose Save pickup entrance.
- **GPS and manual pins.** A reported accuracy of ±100,000 m fails the 75 m GPS check. The rider can choose a fixed starting point instead. The selected point is now available to both self-accept and navigation after refresh. The system records its source, excludes it from live GPS, mileage and automatic arrival events, and refreshes the route after a pin change. Pickup OTP switches the starting point to the kitchen for the customer leg until the rider updates the pin or resumes GPS.
- **Map availability.** Opening an accepted trip directly could load Leaflet's rotation plugin before Leaflet itself. The two now load in dependency order. The desktop WebGL test also showed that ETA and pin labels could appear over a blank map. If MapLibre cannot draw the active route, the screen now switches to the existing Leaflet renderer with the same directions. The desktop test verified both blue lines and basemap content in the rendered output. Both desktop previews used this fallback.

The original “This kitchen has not set its pickup entrance yet” error came from `services/checkout.js`. The customer saw it in `CartDrawer.jsx`. The quote, COD and payment paths use `POST /api/orders/quote`, `POST /api/orders` and `POST /api/create-order`. The server checks each dish's stored restaurant reference and reads that restaurant's pickup point. Saving through `PUT /api/restaurants/me/profile` or the admin restaurant editor writes the two coordinate representations together. The checkout server still rejects missing pickup points, invalid customer destinations and carts that span kitchens.

## Observed delivery

| Step | Evidence |
| --- | --- |
| Cart and checkout | One Truffle Saffron Risotto Bowl, ₹448 COD. The order retained the branch ID, saved pickup and exact test customer coordinates. |
| Kitchen | Accept & Prepare → Ready for Pickup. The restaurant displayed the order's pickup OTP. |
| Offer | The rider confirmed a manual pin, refreshed the dashboard and self-accepted at 34.74 km direct distance. The exact customer pin stayed private before acceptance. |
| Pickup | The routing request used the rider pin and saved DHEERAN entrance. OSRM returned 37.68 km with 12 instructions. Start opened guidance inside the website. |
| Delivery | Restaurant OTP verified. The next routing request used the kitchen and the exact customer pin. OSRM returned 9.43 km with 13 instructions. The rider saw flat, street and landmark details. |
| Handoff | Customer tracking displayed the delivery OTP. Verification and cash confirmation completed a single order. Customer status became Delivered and the rider earned ₹60 in the fixture. |
| Tracking | The manual trip created zero GPS samples and zero measured travel distance. A separate accepted order started with weak GPS, used a map tap and switched to a browser-simulated accurate GPS fix without charging the jump to travelled distance. |

The app sends the exact selected coordinates to the road router. A road may end short of a building entrance. Distance on the offer is a straight-line estimate. Road distances and the number of instructions can change when the routing provider updates its data.

**Local screenshots** · [Manual offer](../build/pickup-entrance-e2e/manual-offer.png) · [Desktop pickup](../build/pickup-entrance-e2e/desktop/manual-pickup.png) · [Desktop customer route](../build/pickup-entrance-e2e/desktop/manual-drop.png) · [Mobile pickup](../build/pickup-entrance-e2e/manual-pickup.png) · [Mobile customer route](../build/pickup-entrance-e2e/manual-drop.png)

## How to use the rider screen

1. Open Delivery partner → Nearby → Pin my location manually. Tap or drag the map to your current position, search for a place, or enter latitude, longitude.
2. Choose **Use pin & go online**. The default pickup radius is 0 for all zones. An administrator can set a specific radius in Dispatch. The offer countdown is separate from distance.
3. Choose **Accept Order** and **Start**. On an already accepted order with weak GPS, Start opens the manual picker. Choose **Use this pin** to continue.
4. Choose **Pickup → Arrived at Restaurant** and confirm the restaurant OTP. Start the customer route. Choose **Delivery → Arrived at Customer**, verify the customer OTP and confirm cash only after receiving it.
5. A pin stays fixed. Choose **Update my pin** as you move or **Use GPS** for live customer tracking. Reconfirm a manual pin after 15 minutes for new offers. An active delivery can continue.

## Code and storage

| Area | Files involved |
| --- | --- |
| Branch and order data | `models/Restaurant.js`, `models/Order.js`, `services/restaurantPickup.js`, `routes/restaurantRoutes.js`, `routes/adminRoutes.js` |
| Checkout | `routes/dishRoutes.js`, `routes/orderRoutes.js`, `services/checkout.js`, `services/payments.js`, `services/delivery.js` |
| Offers and position | `models/DeliveryPartner.js`, `models/Dispatch.js`, `services/dispatch.js`, `routes/deliveryRoutes.js`, `routes/mapRoutes.js` |
| Storefront | `src/App.jsx`, `src/api.js`, `src/components/CartDrawer.jsx`, `DishCard.jsx`, `DishModal.jsx` |
| Restaurant and admin | Under `src/components/` — `PickupEntrance.jsx`, `EntranceMap.jsx`, `RestaurantDashboard.jsx`, `AdminPanel.jsx`, `DispatchPanel.jsx`, `location.css` |
| Navigation | `src/components/DeliveryDashboard.jsx`, `OrderNavigation.jsx`, `OpenRouteMap.jsx`, `delivery.css`, `navigation.css`, `src/navigation/useDirections.js`, `useRiderLocation.js` |
| Regression tests | `tests/manual-delivery.test.js`, `tests/pickup.test.js`, `tests/security.test.js`, `tests/delivery.test.js`, `tests/browser.test.js`, `tests/rider-gps.test.js` |

Pickup saves keep `pickupLocation.lat`, `pickupLocation.lng`, `pickupLocation.formattedAddress` and `geo.coordinates` together. GeoJSON is [longitude, latitude]. Orders keep a pickup snapshot. A real pickup save can fill absent pickup snapshots for active orders of that branch. Rider records include `locationSource` (manual or gps). The changes require no collection reset, bulk migration or production deployment.

## Test evidence

- **Final full run with DHEERAN enabled — 54 passed, 0 failed, 0 skipped in 222.6 seconds.** This includes pickup editing, checkout validation, duplicate submission handling, self-accept, GPS recovery, both OTPs, COD, simulated online payment checks and order-tracking permissions.
- Mobile viewport using Leaflet, 3/3 checks passed. The tests used a synthetic customer address and simulated a reverse lookup outage to verify that the confirmed pin survived. The restaurant editor has separate geocoder response, GPS and drag checks.
- Desktop starting with MapLibre, 3/3 checks passed. The test inspected the rendered map for the road background and route line on the pickup and delivery previews and on the overview opened after Start for an existing assignment. All three used the Leaflet fallback with OpenStreetMap data.
- The combined tests initially caught a GPS timeout during pickup preview. A recent precise fix now survives a transient timeout until its original 55-second expiry. Low accuracy and permission denial still block GPS. A later combined run timed out waiting for the pickup OTP field during a test environment interruption. The complete order flow passed on separate mobile and desktop reruns.
- Lint, whitespace checks and the Vite build passed. The bundled MapLibre file is about 1.05 MB before gzip and triggered a size warning.

## Repeat the isolated check

With the local storefront running on port 5173, use this PowerShell command from the project root. Without the local menu flag the test uses a generic fixture kitchen.

```powershell
$env:CHEFNAVI_LOCAL_MENU = '1'
node --test tests/manual-delivery.test.js
```

Set `CHEFNAVI_MAPLIBRE=1` to exercise the desktop WebGL map. The default check uses mobile viewport dimensions and Leaflet. Both use the app's road routing endpoint. The automated checks exercise browser behavior and saved coordinates. A physical ride, on-site verification of either gate and a real money transfer are outside this test.

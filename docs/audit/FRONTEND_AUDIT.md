# Frontend, interaction and accessibility review

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Browser findings

Anonymous production at 390 × 844 and 1366 × 844 returned a zero-length dish list. Both browser views rendered the empty-filter text, one or more h1 headings and zero dish cards, with 0 px horizontal overflow, zero observed page exceptions and zero console errors. These runs exercised the public entry only. The production JS filename differed from this working tree. The broader test suite ran locally against disposable fixtures.

The primary client has 40 files in the literal import graph from `src/main.jsx`. All primary relative imports resolved. The production build transformed 204 modules. `src/mobileTest.jsx` and its CSS belong to a separate harness. The 2D Leaflet trip component, rider route renderer and customer entrance picker serve different interaction needs. Their separate tile and lifecycle logic is a maintenance concern when testing fallback behavior.

## Screen review

| Surface | Evidence and behavior | Gap or next verification |
| --- | --- | --- |
| Routing and sessions | src/main.jsx:8–12 and src/App.jsx:81–91,200–339 restore the session, gate /admin, /delivery, /restaurant and switch dashboards from the storefront. Standalone dialogs also check user role. | The backend rechecks permissions. Browser history and roleView are separate control paths. Test back, refresh and sign-out across all three deep links. |
| Store, gallery and dish views | src/App.jsx:93–121,545–626 handles debounce, loading, errors, no results and retry. DishCard, DishModal and PopularGallery render the item flow. | Public empty state currently blames filters on an unfiltered visit. Configurable categories and kitchen browsing remain gaps (CN-DEP-001, CN-FE-002, CN-FE-007). |
| Basket and checkout | src/App.jsx:46–52,77–79,123–155 and CartDrawer.jsx:6–14,39–82,94–175 persist and adjust items. Quote errors and payment dismissals are visible. Attempt IDs are cleared on success. | Mixed kitchens and stale prices need earlier guidance. The server controls totals. Empty address fetch results and failures can look identical. |
| Login and account | AuthModal.jsx:82–110, PartnerPortalModal.jsx:64, AdminLogin.jsx and ProfileModal.jsx:42–71,185,249 support login, verification, profile and address changes, sessions and role switching. | No integrated reset or change-password UI. A delete rejection can be silent. OAuth, email receipt and real media access need provider checks. |
| Tracking and history | OrdersModal.jsx:60–118,217–278,314–334 supports owner lookup, polling, details, OTP and replay. LocationPicker.jsx:75–79 requires a confirmed pin. | Cancel and review actions have no caller. Keyboard access to history and the guest route transport are incomplete. |
| Restaurant | RestaurantDashboard.jsx:91–96,185–213,253–290,326–354,429–456 handles application status, totals, order actions, PINs, menu stock, images and pickup. | Order errors and delete failures are handled unevenly. Incoming order data includes past orders. No separate evidence of a paginated history report. |
| Delivery | DeliveryDashboard.jsx:93–154,186–285,347–399 and OrderNavigation.jsx:112–188,279–381 provide availability, offers, active trip, return, earnings, manual arrival, OTP and issue handling. | The manual fallback fails its callback and wrapper contracts (CN-FE-001). A real mobile ride is unverified. |
| Administrator | AdminPanel.jsx:117–152,654,885–1163 and DispatchPanel.jsx show KPIs, role approvals, orders, exports, delivery monitoring and controls. | First 100 rows only in two views. Audit feed invisible. Several generic deletes lack confirmation. See CN-FE-006 and CN-BE-003. |
| Support and offers | ContactModal.jsx:12–19,33–38, OffersModal.jsx:4–24, Footer.jsx:154–159 and Navbar.jsx:104–116. | Local send confirmation is disconnected. Discount copy and social/legal destinations need owned content. |
| Practice | live/app.jsx and src/tracking/Trip.jsx render per-role selectors, both pins, GPS or simulation, ETA, fleet and replay. | Separate local trust and persistence. Prior practice evidence was not counted as a fresh production ride. |

## State and lifecycle

- App has 24 textual useState calls. Component-level state and lazy imports control dialogs. Browser persistence covers the basket and theme. Guarded fetch callbacks avoid applying earlier search responses after cleanup. Axios may still complete those requests.
- The screen timer, polling and realtime logic can overlap (CN-PERF-003). Debounce and sequence guards are local. `src/navigation/useDirections.js:43–123` maintains in-flight work but the proxied request misses the abort signal (CN-MAP-005).
- `src/components/OpenRouteMap.jsx:53,83,95,118,256,288,300,329` removes maps and layers. The trip map disconnects observers, cancels animation frames and removes its map. `src/navigation/useRiderLocation.js` clears watchers and timers. `src/tracking/useWakeLock.js` releases the lock. No retained-memory measurement or confirmed heap leak. Contact and notification timers warrant an unmount test.
- `eslint.config.js` checks undefined names, duplicate keys, unreachable expressions and unused variables. It does not check API method existence, exhaustive hook dependencies or interactive semantics. This explains why lint passes with CN-FE-001. The six unused primary wrapper calls are detailed in [API inventory](BACKEND_AUDIT.md). Zero static references alone do not justify deleting a dependency.

## Accessibility and mobile

The production Lighthouse runs each scored 100 for weighted accessibility and still reported an unweighted label/name mismatch. Pointer-only order history is a separate source finding (CN-FE-009). Modal focus containment, error announcements, keyboard map alternatives, touch targets with a software keyboard, Tamil text expansion and screen-reader order require manual assessment. The local browser scenario exercised a 390-pixel rider screen, GPS recovery and handoffs. Native background navigation and physical-device testing are outside the observed evidence.

## Complete client source ledger

Counts are textual hook sites including definitions of custom hooks. The API column records references, including the invalid patch call. The CSS column lists detected width breakpoints in pixels. The entry CSS, test overlay, local practice and shared map styles are separate.

| File | Lines | State | Effects | Other hooks | Client references | CSS widths |
| --- | --- | --- | --- | --- | --- | --- |
| index.html | 28 | 0 | 0 | — | — | — |
| live/app.jsx | 350 | 21 | 4 | useLive, useRef, useWakeLock | — | — |
| live/index.html | 5 | 0 | 0 | — | — | — |
| live/styles.css | 49 | 0 | 0 | — | — | 800 |
| src/App.jsx | 777 | 24 | 5 | useLocation, useNavigate, useMemo | session, getDishes, logout | — |
| src/api.js | 166 | 0 | 0 | — | — | — |
| src/components/AdminLogin.jsx | 124 | 6 | 0 | — | login | — |
| src/components/AdminPanel.jsx | 1190 | 26 | 1 | useDeliveryEvents | adminDashboard, adminPendingPartners, adminDishes, adminCategories, adminOrders, adminRiders, adminPayments, adminRestaurants, adminCustomers, adminCoupons, updateDish, createDish, deleteDish, adminUpdateOrder, updateCategory, createCategory, updateRestaurant, createRestaurant, updateRider, createRider, updateCoupon, createCoupon, adminApprovePartner, adminRejectPartner, exportOrdersExcel, exportOrdersPdf, syncRefund, deleteCategory, deleteRestaurant, adminToggleCustomer, deleteRider, deleteCoupon | — |
| src/components/AuthModal.jsx | 303 | 12 | 1 | useRef | googleLogin, login, register, sendEmailOtp, verifyEmailOtp | — |
| src/components/CartDrawer.jsx | 345 | 12 | 1 | — | getAddresses, quote, placeOrder, createRazorpayOrder | — |
| src/components/ContactModal.jsx | 63 | 5 | 0 | — | — | — |
| src/components/DeliveryDashboard.jsx | 431 | 13 | 5 | useRef, useRiderLocation, useDeliveryEvents | deliveryDashboard, deliveryUpdateProfile, riderStatus, deliveryAcceptOrder, requestDestination, deliveryUpdateOrder, deliveryRejectOrder, decline, reportIssue, patch | — |
| src/components/DishCard.jsx | 59 | 0 | 0 | — | — | — |
| src/components/DishModal.jsx | 57 | 0 | 0 | — | — | — |
| src/components/DispatchPanel.jsx | 124 | 5 | 1 | useRef, useDeliveryEvents | dispatch, configure, adjust, resolve, nearbyRiders, adminUpdateOrder | — |
| src/components/EntranceMap.jsx | 664 | 19 | 3 | useRef, useLayoutEffect | nearbyPois, lookup | — |
| src/components/ErrorBoundary.jsx | 42 | 0 | 0 | — | — | — |
| src/components/Footer.jsx | 193 | 0 | 0 | — | — | — |
| src/components/LocationPicker.jsx | 102 | 4 | 0 | — | confirmDestination | — |
| src/components/Navbar.jsx | 270 | 2 | 0 | useRef | — | — |
| src/components/OffersModal.jsx | 70 | 0 | 0 | — | — | — |
| src/components/OpenRouteMap.jsx | 388 | 6 | 20 | useRef | — | — |
| src/components/OrderNavigation.jsx | 389 | 16 | 2 | useRef, useCallback, useDirections, useLayoutEffect | — | — |
| src/components/OrdersModal.jsx | 337 | 9 | 4 | useDeliveryEvents | locationRequests, trackOrder, getMyOrders, newDeliveryCode, clearMyOrders | — |
| src/components/PartnerPortalModal.jsx | 375 | 24 | 0 | — | riderLogin, login, sendEmailOtp, verifyEmailOtp, registerRestaurant, registerDelivery | — |
| src/components/PopularGallery.jsx | 60 | 0 | 0 | — | — | — |
| src/components/ProfileModal.jsx | 260 | 12 | 1 | — | getAddresses, updateProfile, addAddress, deleteAddress, sessions | — |
| src/components/RestaurantDashboard.jsx | 468 | 12 | 1 | useRef, useDeliveryEvents | restaurantUploadImage, restaurantDashboard, restaurantDishes, restaurantOrders, restaurantUpdateDish, restaurantAddDish, restaurantUpdateProfile, restaurantResubmit, restaurantRefreshPickupOtp, restaurantUpdateOrder, restaurantDeleteImage, restaurantDeleteDish | — |
| src/components/RideGuidance.jsx | 94 | 1 | 1 | — | — | — |
| src/components/RouteMap.jsx | 182 | 1 | 10 | useRef, useDirections | — | — |
| src/components/delivery.css | 94 | 0 | 0 | — | — | 800 |
| src/components/location.css | 73 | 0 | 0 | — | — | 650, 450 |
| src/components/navigation.css | 234 | 0 | 0 | — | — | 899, 900, 400 |
| src/index.css | 1428 | 0 | 0 | — | — | 1120, 820, 960, 600, 860 |
| src/main.jsx | 13 | 0 | 0 | — | — | — |
| src/mobileTest.css | 46 | 0 | 0 | — | — | 700 |
| src/mobileTest.jsx | 166 | 9 | 4 | useRef | logout, me | — |
| src/navigation/openRouting.js | 135 | 0 | 0 | — | calculateRoute | — |
| src/navigation/routeProgress.js | 109 | 0 | 0 | — | — | — |
| src/navigation/useDirections.js | 136 | 6 | 3 | useMapLibraries, useDirections, useMemo, useRef | — | — |
| src/navigation/useRiderLocation.js | 160 | 4 | 2 | useRiderLocation, useWakeLock, useRef | riderFix | — |
| src/tracking/Trip.jsx | 186 | 2 | 3 | useRef | — | — |
| src/tracking/trip.css | 19 | 0 | 0 | — | — | 720 |
| src/tracking/useWakeLock.js | 31 | 1 | 1 | useWakeLock | — | — |
| src/useDeliveryEvents.js | 88 | 0 | 1 | useDeliveryEvents, useRef | — | — |
| src/utils/googleMapsLoader.js | 40 | 0 | 0 | — | — | — |

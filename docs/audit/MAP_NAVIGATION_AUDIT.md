# Map, address accuracy and in-site navigation

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Can Start guide a rider to the customer's pin?

**Yes in the isolated flow, with conditions.** The main website has an in-page navigation view. Customer confirmation preserves the pin independently of the address label. A fresh rider fix, appropriate assignment, a valid destination and a route or direct proximity are required. The complete live trip is unverified. The public shop had no dishes, the production configuration was unavailable and no physical ride was performed.

| Situation | Actual behavior | Evidence |
| --- | --- | --- |
| New checkout | Tap, drag, enter coordinates, select a search result or use location. The initial camera center is not an entrance. Review street, town and PIN, then confirm. | `src/components/EntranceMap.jsx:10–14,490–538,556–610,647–658`, `src/components/LocationPicker.jsx:8–52` |
| Address autofill | Reverse lookup supplies suggestions. A version counter prevents an old response moving a newer pin. A landmark can be saved separately. A door number is optional. Moving over 35 m clears earlier floor, landmark and delivery instructions and suppresses stale fallback fields. | `src/components/EntranceMap.jsx:490–535,621–647` |
| Saving | A confirmed non-manual point is required. Street, city and a six-digit postal code are validated. Text normalization strips repeated postal tokens and deduplicates address components. Coordinates are stored as [longitude, latitude]. | `services/delivery.js:71–102`, `services/payments.js:46–60` |
| Pickup | Eligible riders are selected by spherical distance to the kitchen. The pickup snapshot takes precedence over the kitchen fallback. Start on an accepted job advances to Going to Restaurant. | `services/dispatch.js:8–42,80–83`, `src/components/OrderNavigation.jsx:112–120,173–188` |
| Customer trip | After pickup, the target is the saved delivery location. The label and instructions are shown separately. Start advances to On the Way and opens guidance inside the site. | `src/components/OrderNavigation.jsx:112–139,173–193,220–255` |
| Old or unresolved address | A missing or unconfirmed drop triggers a pin request. The customer uses Track Order to confirm or an authorized administrator can assist. Pending Start can resume once ready. An area name alone cannot establish a doorway. | `src/components/OrderNavigation.jsx:119–139,173–193,210–213`, `src/components/LocationPicker.jsx:79–102` |
| Arrival | Within 25 m of the actual entrance the local guidance prompts a visual check. Reaching a snapped road endpoint away from the pin produces a separate warning. Neither state confirms handoff. | `src/navigation/routeProgress.js:83–108` |
| Customer tracking | The owner opens Track Order or order history. Before live samples, order status can still appear. Delivery GPS, timeline and limited replay are scoped. A guest needs the original device proof. Detailed guest routing has a separate defect. | `src/components/OrdersModal.jsx:60–118,217–278`, `routes/orderRoutes.js:39–50`, CN-MAP-001 |

A rider navigation request, customer live marker and guest road overlay are separate functions. CN-MAP-001 does not establish that every rider Start fails. The older screenshot cannot identify the current deployed revision.

## Providers actually selected in the inspected tree

- **Local default** — `src/navigation/openRouting.js:6–21` selects open mode unless explicitly set to Google. The checked local runtime files contained a browser key in `.env`. The current `.env.local` did not contain that key. Presence alone does not switch modes. Production build variables remain unknown.
- **Base map** — MapLibre GL uses OpenFreeMap Liberty vector styling, with configurable OpenStreetMap raster tiles. Leaflet handles the non-WebGL path. Turf generates an accuracy circle. Map controls include marks, camera movement, route alternatives, fit and follow. See `src/components/EntranceMap.jsx:41–66,147–182,212–243,321–363` and `src/components/OpenRouteMap.jsx:33–48,191–250,337–387`. A blank tile can be a rendering or network issue even with valid GPS. No physical GPU capture was available.
- **Search and nearby landmarks** — Nominatim is the open default, Photon can be configured and Overpass supplies local POIs. A submitted search adds Tamil Nadu context for the customer when appropriate. The picker allows literal coordinates. Google mode can request Places suggestions and use the Geocoder. The seven-second lookup branch can fall back to open lookup. The form submits explicitly. Continuous type-ahead is absent. See `services/geocoding.js:123–166,190–273,316–383` and `src/components/EntranceMap.jsx:395–430,472–487,556–610`.
- **Roads** — `src/navigation/openRouting.js:112–134` posts to the server unless a direct Valhalla URL is configured. `routes/mapRoutes.js:131–167` defaults to OSRM and adapts response steps to a Valhalla-shaped payload. An optional server Valhalla override changes the provider. The inspected local files had neither override. The UI calls open routing Valhalla even with default OSRM. The default profile maps motorized scooter requests to driving. Pedestrian support depends on the configured endpoint.
- **Google option** — `src/navigation/useDirections.js:15–40` requests the Google Routes library, alternative routes or one intermediate stop and traffic-aware motorized routing. `src/components/EntranceMap.jsx:257–300` uses an advanced marker and place details. The selected open provider cannot substantiate Google traffic, satellite coverage or a motorcycle-specific route. No billing or key validation was attempted.

## Local place-name evidence

Only public town names and a derived town center were used. The geocoding service ran without a database connection to avoid persistent cache writes. Timings are individual elapsed samples from this machine. The inspected results describe strings and available fields. They cannot establish accuracy at a private address.

| Query | Results | Observation |
| --- | ---: | --- |
| Kethanur | 2 | First lacked the intended Tiruppur and Palladam context. Second contained both. Initial sample 761 ms. |
| Kethanur, Tiruppur | 1 | Candidate included the desired district and Palladam context. |
| Kethanur, Palladam, Tiruppur | 1 | Same contextual match. No independent entrance confirmation. |
| Palladam | 2 | Top result had town and district context, no street or postal code. 854 ms. |
| Palladam reverse | 1 | Town and postal field present, street absent. |
| Tiruppur | 2 | Top result represented broader geography with no populated street, city or postal field in the normalized output. 2,377 ms. |

Use **Kethanur, Palladam, Tiruppur** to narrow the search, check district, street and postal code, then drag the pin to the physical entrance. The six decimals displayed describe numeric precision. GPS uncertainty, provider road snapping and missing house numbers still matter. Search and pickup use a rectangle with longitude starting at 76.2 and latitude ending at 13.65. Checkout uses 76.1 and 13.6. Neither rectangle alone defines the actual state boundary. See CN-MAP-002–003.

## GPS, distance and route progress

| Mechanism | Observed policy |
| --- | --- |
| Phone acquisition | HTTPS or localhost required. High-accuracy watch, 12 s request timeout, 8 s lower-accuracy fallback, retry when visible and stale. A client point expires at 55 s. `src/navigation/useRiderLocation.js:12–16,42–65,93–124` |
| Upload | Fresh new samples only. Minimum spacing around 3 s moving or initially, 15 s otherwise. Moving means speed above 5 km/h or displacement of at least 10 m. Search refreshes after more than 100 m. `src/navigation/useRiderLocation.js:130–158` |
| Server acceptance | Accuracy within 75 m, valid ranges, under 60 s old, no more than 5 s ahead, ordered samples and speed at most 140 km/h. Heading can derive from successive points. `services/telemetry.js:15–29` |
| Discovery | Available and recent within 90 s. Configurable default 30 km, anchored to pickup. Isolated fixtures included 30 km and excluded 30.1 km. Eligibility radius differs from road distance. `services/dispatch.js:8–42` |
| Proximity and handoff | 95 m pickup proximity and 180 m approaching-customer event are separate from the local 25 m guidance prompt. Customer arrival, OTP and COD confirmation are explicit. `routes/deliveryRoutes.js:121–160,206–299` |
| Route and ETA | Road length and duration come from provider output. Local progress projects onto the route and scales remaining distance and duration. Open estimates exclude live traffic. Voice prompts use available browser speech synthesis. `src/navigation/routeProgress.js:83–108`, `src/components/RideGuidance.jsx:25–59` |
| Deviation and retry | Gap greater than the larger of 55 m and reported accuracy triggers deviation logic with a 12 s guard. On-route refresh has mode, elapsed time and movement conditions. No request per GPS point. `src/navigation/useDirections.js:75–123` |
| Caching | In-process route cache uses an approximately 30 m origin cell, exact destination, 20 s lifetime and 512 entry cap. A cold instance starts anew. `services/telemetry.js:32–49`, `routes/mapRoutes.js:143–146` |
| Failure | Direct practice estimates can use a straight-line approximation. The main OSRM handler returns a route error on failure. UI timing at 20 s, Axios at 25 s and up to two 15 s server attempts can disagree. The current proxy lacks cancellation propagation. CN-MAP-005 |

Live customer refresh can be slower than uploads because of polling, connectivity and page visibility. Screen wake lock is best effort. No dependable locked-screen navigation, offline route packs, independent lane-level validation or guaranteed doorway precision was established.

## Capacity, prices and limits

The map router sets 40 requests per minute locally to its limiter. Search uses a 15-minute in-memory cache, up to 24 hours in the shared cache, 1,150 ms spacing in its database-backed queue and 1,100 ms in its local fallback. Overpass has a five-minute cache and four-second process throttle. Investigate concurrent instances, retry behavior and location retention before launch. See `services/geocoding.js:7–15,55–119,334–355` and `routes/mapRoutes.js:92`.

Public Nominatim limits usage to at most one request per second and disallows client-side autocomplete. A per-instance limiter cannot ensure an application-wide cap. Review attribution, client identification, caching and provider changeover with the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) and [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). Keep personal information out of unapproved public services. Select an appropriately hosted service before relying on high-volume navigation.

Monthly cost is **UNKNOWN**. Forecast separate map loads, place details, forward and reverse lookups, POIs, road requests, reroutes and retries. Apply actual regional prices, included usage and contracted quotas to each provider. Open data still needs serving capacity. For optional Google mode check [SKU pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and [key restrictions](https://developers.google.com/maps/api-security-best-practices). M10–M12 cover account checks. No provider or setting was changed.

The MapLibre chunk measured 1,045,545 raw bytes and 278,318 gzip. See [performance baseline](PERFORMANCE_BASELINE.md). Measure time to interactive map, first tile, first fix, route response, drift and battery on consenting devices before accepting field readiness. No map FPS or real phone latency was collected.

## Phase 02 acceptance evidence

Use synthetic orders in an isolated preview with a consenting tester. Compare the submitted pin with the stored point, the rider target and the customer marker at the same precision. Include a road ending before the entrance, unconfirmed legacy pin, same-name villages, refusal and recovery of GPS, weak coverage, route outage, off-route travel, replay cutoff, customer and guest view, and single-credit COD completion. Record differences in metres and anonymized timings. Full street names and private track logs are unnecessary.

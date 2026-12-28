# CHEFNAVI live delivery tracking

## Try a delivery on this computer

Use Node 24 and the project's installed dependencies. Run `npm run live` in the project folder. This builds the practice site and starts it on [127.0.0.1:5186](http://127.0.0.1:5186/). Keep the process running. Use Ctrl+C to stop it when launched in a terminal. The optional environment variable `LIVE_PORT` changes the port.

The practice site has an order desk and four connected views. Use separate tabs on the same computer. Switch between orders with the order number selector.

1. In [Order](http://127.0.0.1:5186/), choose a city and add food. Search for an address or tap the delivery entrance. **P** marks the kitchen and **D** marks the drop. Drag **D** for a more precise pin. Check the coordinates and enter the final address. Editing the text preserves the pin. The drop must be within 30 km of the pickup.
2. For a nearby test, first choose a place near you and press **Use this pin as practice pickup**. Then tap the actual delivery entrance. This changes only the new test order. Include the city after a comma when searching outside the menu city.
3. Press **Place test order** to open [Track](http://127.0.0.1:5186/track). This screen shows progress, a route estimate, the delivery OTP after pickup and a replay after completion.
4. In [Kitchen](http://127.0.0.1:5186/restaurant), press **Accept order**, then **Start preparing**. Keep the pickup PIN here until handoff.
5. In [Rider](http://127.0.0.1:5186/driver), select the order, enter the rider name and press **Accept order**. Choose **Simulate this leg** at 1×, 4× or 16× speed. The pickup milestone triggers within 95 m. Let the simulation reach the pin. Enter the kitchen PIN and verify pickup.
6. Press **Simulate this leg** again to reach the customer. The nearby alert triggers within 180 m. Use the customer OTP from Track at the final pin to complete delivery. Press **Replay** on Track or drag the timeline slider.
7. In [Fleet](http://127.0.0.1:5186/ops), watch active riders, recent speeds and GPS accuracy, order counts, route cache statistics and connected sockets. Open an order to inspect it.

The practice desk is a single trusted operator's simulation. Anyone with access to it can switch roles. Use test data only. Orders and positions persist locally in `~/.chefnavi/live-practice/tracking.db` (SQLite WAL). It has no connection to the application's accounts, payment provider, email or MongoDB. A restart preserves events and fixes. Resume an interrupted simulation using the rider screen.

## Browser GPS

Choose **Start real GPS** instead of simulation after accepting an order. One location source is used throughout a practice order. Allow precise location and keep the rider page visible. The rider view requests a screen wake lock where supported. The browser may suspend location updates when hidden or locked. The customer and Fleet can remain open on the computer.

The default server listens on this computer only. For a separate phone, use a trusted HTTPS reverse proxy with WebSocket support, preserving the external Host and setting X-Forwarded-Proto to https. Start a fresh practice server with a new random `LIVE_RIDER_KEY` of at least 32 characters in the process environment. Privately open `/pair?key=<private-session-key>` on that HTTPS host to set a rider cookie. The key can pair devices while the session is active. The proxy must protect its logs, preserve the external host and never forward an untrusted request as local. The session ends eight hours after startup or when stopped. Clear the environment key afterwards. Paired riders can work on active practice orders only. Keep the control desk private. No public proxy starts with the app.

Address search and reverse lookups use Nominatim. Map imagery uses OpenStreetMap. Road routing uses OSRM. These providers receive relevant queries, coordinates or tile requests. Configure `NOMINATIM_URL` and `OSRM_URL` for your own services before wider use. The practice UI marks an unavailable road route as a dashed direct estimate. The estimate is unsuitable for turn-by-turn navigation.

## Existing CHEFNAVI app

Use the existing sign-in, checkout and dispatch flow. The simulator is separate from the regular rider dashboard. Keep using the regular dashboard's **Start** control for in-site road directions.

- Restaurant staff can expand **Rider approaching** under Incoming Orders during pickup. The pickup PIN and approach map disappear after handoff.
- The delivery partner still self-accepts and confirms both handoffs. Reaching the pickup radius advances the pickup step. The nearby notification leaves final arrival, OTP verification and payment confirmation with the rider.
- Customers use **Track Order** or select an order in order history. The customer map shows the delivery leg and its recorded trail. **Show live directions here** opens detailed routing. **Order timeline** includes recorded milestones.
- The admin dispatch panel displays the fleet and recent GPS summaries. The tracking endpoint checks order access before returning a trail. The delivery replay reads at most 2,000 points from the last 24 hours. MongoDB uses a TTL index on the breadcrumb timestamp. Verify the TTL index when deploying with automatic index creation disabled.
- GPS readings with uncertainty above 75 m, impossible speeds above 140 km/h or expired timestamps are rejected. The client targets 3-second updates while moving and 15 seconds while stationary. A new fix is required for an update. Route lookups share a 20-second cache for nearby origins while preserving the exact destination.

## Checks

| Command | Coverage |
| --- | --- |
| `npm test` | Application checkout, rider GPS, OTPs, payments, permissions, tracking and data persistence |
| `npm run test:live` | Browser checkout to replay in four views, plus a phone-size browser with simulated location readings |
| `npm run test:mobile` | Existing disposable rider and order desk with emulated mobile geolocation |
| `npm run lint` | Source checks |
| `npm run build` and `npm run build:live` | Application and practice builds |

The browser tests use Chrome. They exercise simulated movement and test accounts. A field trial on a physical phone is still needed to assess device accuracy, battery behavior and real-world network coverage.

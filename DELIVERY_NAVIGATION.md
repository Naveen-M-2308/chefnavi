# ChefNavi delivery operations

## Setup

Run `npm ci` and `npm run dev` with Node 24 and MongoDB available. Vite serves the store and proxies the Express API and Socket.IO. Keep the existing local environment file. [Environment example](.env.example) lists deployment settings. Use separate, stable random secrets for `JWT_SECRET` and `DELIVERY_OTP_SECRET`. Set `MONGO_URI` to persistent storage and disable memory fallback for live orders.

Partner registration requires email verification via the configured SMTP account. The delivery portal collects a photo, licence number, vehicle, mobile, name, email and password. Admin reviews the registration under **Delivery Riders**. Rejecting a pending registration disables it and retains its record. Store rider documents and database backups with restricted access. HTTPS or localhost is needed for GPS.

## Order flow

1. At the pickup entrance choose **Restaurant Profile → Set pickup pin from GPS → Save Profile**. An address alone cannot qualify a restaurant for nearby dispatch.
2. The customer searches, uses GPS or taps the map, then moves the pin to the exact entrance and confirms the structured address. The order keeps an independent snapshot. Keep guest checkout in the same browser for tracking. A guest order number alone cannot retrieve live data.
3. The restaurant accepts, prepares and marks the order ready. An approved rider chooses **Go online**. Nearby pickup offers require a recent GPS fix within 90 seconds, an accuracy estimate within 500 m, an unassigned ready order and both pins. The default pickup radius is 30 km. Admin can change the radius, offer window and payout in **Dispatch and monitoring**.
4. Select a card for a preview, then **Accept Order** to claim it. Each offer has a server deadline, initially 30 seconds. A decline or timeout releases that rider's offer. The customer order remains available to other eligible riders. Offer distances use spherical distance. The rough time estimate assumes 22 km/h plus five minutes. The map uses the routing service for road distance and travel time.
5. **Start** begins pickup navigation. Tap **Pickup → Arrived at Restaurant** and confirm the restaurant's current pickup code. The map switches to the customer entrance. **Start** on this leg begins customer tracking. An online rider's GPS also supports dispatch and admin monitoring. Keep the dashboard in the foreground. Closing the browser or locking a phone can suspend location updates.
6. **Delivery → Arrived at Customer → Verify Delivery OTP** verifies the customer's four-digit code. It expires after 30 minutes or five incorrect attempts. The order owner can request another code in tracking. Confirm collection for cash orders before **Complete Delivery**. Only completion credits earnings.
7. Review trip issues and record resolutions in **Delivery Riders**. Admin can find nearby riders, assign an eligible rider, release before pickup, and adjust balances with a reason. Today's metrics use India time. Distance is estimated from GPS samples received during each completed trip. Legacy trips without GPS or payout snapshots do not contribute a fabricated value.

## When an order is missing or a code fails

- For a missing offer, confirm the kitchen pressed **Ready for Pickup**, the customer has confirmed the entrance and the partner is online with no active delivery. Compare the pickup distance with the admin radius. A declined or expired offer does not return to the same rider in that dispatch round.
- For a pickup error, match the full order number in **Restaurant Panel → Incoming Orders** and on the rider screen. Use **Arrived at Restaurant** before entering the code. If the code is missing or locked, the restaurant can use **Create Pickup OTP** or **Refresh Pickup OTP**. Share only the newest code for that order. A successful pickup consumes it.
- The delivery code appears in the customer's **Track Order** view after the rider starts the customer leg. Use **Get new delivery OTP** when it expires or locks. Previously generated delivery codes cannot be read from the rider dashboard.
- If navigation has no destination, the customer can open **Track Order** and use **Confirm exact delivery pin**. Admin can also confirm the entrance in **Delivery Riders** after speaking to the customer. A missing pickup pin needs a GPS fix at the kitchen, followed by **Save Profile**.

## Navigation services

- Localhost uses Leaflet, OpenStreetMap and Valhalla scooter routing. These development services can rate limit or fail. No live traffic estimate is supplied. GPS, destination and optional stop coordinates are sent to the routing service. Customer search and reverse lookup use the Photon-compatible server configured through `PHOTON_URL`. The local development fallback uses the public Photon demo. Network failures leave manual address entry and pin confirmation available.
- For production open maps set `VITE_MAP_PROVIDER=open`, an OSM-compatible `VITE_TILE_URL` and the server-only `VALHALLA_URL` including `/route`. A public `VITE_VALHALLA_URL` overrides the proxy. Configure `PHOTON_URL` with a server origin supporting `/api/` and `/reverse/`. Arrange capacity and privacy terms with providers before sending customer data. See the [Valhalla demo policy](https://valhalla.github.io/valhalla/#demo-server), [Photon](https://github.com/komoot/photon) and [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).
- Other hosts default to Google for directions. Set `VITE_MAP_PROVIDER=google` to use it locally too. Enable billing, Maps JavaScript API and Routes API in the Google Cloud project. Restrict `VITE_GOOGLE_MAPS_API_KEY` by origin and required APIs and supply `VITE_GOOGLE_MAP_ID`. See the [Google setup guide](https://developers.google.com/maps/documentation/javascript/routes/start). Vite variables are public and require a rebuild after changes.
- Use a long-running Node server with WebSocket upgrades for `/socket.io`. The serverless API wrapper alone does not run the socket server. In a split deployment route HTTP and sockets to the same service, set `VITE_SOCKET_URL` and allow the frontend origin in `CORS_ORIGIN`. This implementation targets one Node process. Multiple replicas need a shared event adapter and rate-limit store.

## Database and recovery

GeoJSON uses longitude first. The `2dsphere` indexes cover partner and restaurant `geo`, order `pickupLocation` and `deliveryLocation`. The active rider and payment indexes prevent duplicate assignments and reused payment IDs. Dispatch settings and per-rider offers are separate collections. Check index creation on deployment before accepting traffic.

Run `npm run migrate:delivery` for a read-only inventory of active orders. With an approved private `PHOTON_URL`, the migration attempts exact street, house, city and postal matches. Review the counts before `npm run migrate:delivery -- --apply`. Write mode fills missing values only on records that have not changed since inspection. A unique matching legacy rider contact can restore an assignment. No pin is inferred from an area name alone. Customers and admins can use **Confirm exact delivery pin** for missing locations. The restaurant must supply missing pickup coordinates. Verified pins cannot be overwritten through the recovery route.

## Verification

Run `npm run test:mobile` for a full two-browser practice trip. It uses the existing rider dashboard, simulated Chrome GPS, a disposable MongoDB and the real Express order and payment gates with a simulated cash handoff. It requires internet access for the route provider.

For local testing, `npm run mobile` starts a loopback-only practice session for eight hours on port 5194. Open the two paths in the printed session file using the origin `http://127.0.0.1:5194` on that computer. Keep those links private. The **rider** page uses the device GPS. The **desk** page displays the latest position when online, lets the tester choose two map points, and supplies the stage-specific handoff codes. These local links do not work directly from another device.

The temporary private HTTPS preview serves the same rider and desk components with a separate Cloudflare Worker and test database. Both screens require the same ChatGPT owner account. The preview refreshes by polling. It does not connect to the store's MongoDB, Socket.IO service, merchant account or real rider credentials. After the trip, select **Clear trip and GPS data** on the desk. Access ends at the configured deadline. Expired records are removed on the next authenticated visit.

Run `npm run lint`, `npm run build` and `npm test`. Automated tests use ephemeral MongoDB, synthetic checkout records, the real Express app and Chrome with simulated geolocation. The initial run may download MongoDB. The browser test requires installed Chrome, or set `CHROME_CHANNEL=msedge` for Edge. The live routing test requires a network connection and a working route provider. No real payments, email delivery or road trips are performed.

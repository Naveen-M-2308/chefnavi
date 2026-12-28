# Database architecture, integrity and recovery

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## Target identity comes first

The three configured profiles address different logical databases on the same Atlas host. Their names, usernames, endpoints, IDs and documents have been withheld. **No evidence binds any one profile to the active public deployment.** An empty public list can also result from filtering. Read-only inspection used the native MongoDB driver provided by Mongoose, with no model initialization or application startup. The system resolver initially refused SRV queries. A fresh diagnostic process using the same DNS resolver choice as `config/db.js:4–6` connected. No host settings changed.

| Alias | Local source | Reported role | Connect + ping | Visible collections | Collections with server validators |
| --- | --- | --- | --- | --- | --- |
| A | .env.production-readonly / PROD_READONLY_MONGO_URI | read | 2874 ms | 0 | 0 |
| B | .env / MONGO_URI | readWrite | 2765 ms | 17 | 0 |
| C | .env.production-fresh / PROD_FRESH_MONGO_URI | readWrite | 2797 ms | 17 | 0 |

A reported zero visible collections. It does not establish whether the intended production namespace is empty or permission-limited. B and C reported readWrite privileges. Only read operations were used. The Atlas access list and backups require control-plane confirmation. The first-connect timings include DNS, TLS and authentication and cannot be treated as ordinary query latency.

## Collection and index metadata

Estimated document counts were read for each visible collection. A dash means absent from the inspected list. All observed collections have the ordinary identity index unless noted. Index column names below omit that index. Down arrows denote descending fields. TTL values are in seconds. A zero TTL uses a timestamp as the expiry date. These are metadata observations, with no field values.

| Collection | B count | C count | B secondary indexes | C secondary indexes |
| --- | --- | --- | --- | --- |
| addresses | 0 | 0 | None | None |
| auditevents | 398 | 45 | at TTL7776000 | at TTL7776000 |
| breadcrumbs | — | — | — | — |
| carts | — | 0 | — | user UNIQUE |
| categories | 7 | 0 | name UNIQUE, slug UNIQUE | name UNIQUE, slug UNIQUE |
| checkoutattempts | 5 | 0 | gatewayOrder UNIQUE, expiresAt TTL0 | gatewayOrder UNIQUE, expiresAt TTL0 |
| coupons | 3 | 0 | code UNIQUE | code UNIQUE |
| deliveryoffers | 10 | 0 | rider+order+round UNIQUE, rider+state+expiresAt, order+round+expiresAt | rider+order+round UNIQUE, rider+state+expiresAt, order+round+expiresAt |
| deliverypartners | 7 | 0 | geo.2dsphere+status | geo.2dsphere+status |
| dishes | 14 | 0 | slug UNIQUE, _fts.text+_ftsx | slug UNIQUE, _fts.text+_ftsx |
| dispatchsettings | 0 | 1 | None | None |
| geocode_cache | 58 | — | createdAt TTL86400 | — |
| notifications | — | — | — | — |
| orders | 8 | 0 | orderNumber UNIQUE, checkoutKey UNIQUE, gatewayOrder UNIQUE, pickupLocation.2dsphere+status+deliveryPartner.partnerId, deliveryLocation.2dsphere, activeRider UNIQUE partial, paymentId UNIQUE, deliveryPartner.partnerId+status+completedAt↓ | orderNumber UNIQUE, checkoutKey UNIQUE, gatewayOrder UNIQUE, pickupLocation.2dsphere+status+deliveryPartner.partnerId, deliveryLocation.2dsphere, activeRider UNIQUE partial, paymentId UNIQUE, deliveryPartner.partnerId+status+completedAt↓ |
| otpverifications | 0 | 0 | expiresAt TTL0 | expiresAt TTL0 |
| payments | — | 0 | — | None |
| provider_throttles | 1 | — | None | — |
| restaurants | 5 | 0 | branchCode UNIQUE, geo.2dsphere | branchCode UNIQUE, geo.2dsphere |
| reviews | 0 | 0 | None | None |
| sessions | 3 | 0 | user, expiresAt TTL0, refreshTokenHash | user, expiresAt TTL0 |
| users | 3 | 0 | email UNIQUE, normalizedPhone+role UNIQUE partial, emailHash, phoneHash, phoneHash+role UNIQUE partial | email UNIQUE, normalizedPhone+role UNIQUE partial |

- Users share one collection with a role field. B had one customer, one restaurant account, one administrator and no delivery accounts. All three nonempty password fields matched a bcrypt format. No password data was retrieved. Email hashes were present on all three. No email used the application's encryption marker. No conclusion about other fields or how the records originated follows from that check.
- B had 14 in-stock dishes and five restaurants passing the public approval filter. Only two restaurants also had an open flag and GeoJSON point. Actual orderability still requires checkout verification. Order drafts use CheckoutAttempt. Payment and refund state live on Order. Cart and Payment schema files exist but are outside the server import graph. No dedicated persistent notification collection appeared.
- B had three session documents and C had none. Session expiry and the audit log use TTLs. TTL cleanup is asynchronous. Raw geocode cache and throttle collections are managed through the native connection in `services/geocoding.js:55–112`. The B cache had 58 documents. Cached addresses and pin locations warrant the same access controls as order data.
- No breadcrumb collection was visible in these profiles. `models/Breadcrumb.js` declares a one-day TTL and an order/phase/time index. `routes/orderRoutes.js:39–50` also filters by timestamp, current rider and delivery phase. A missing collection can reflect an unused feature or deployment drift. The practice SQLite history has independent persistence and no equivalent TTL.

## B integrity checks

Counts were computed inside Atlas with restricted projections, short execution limits and no disk-backed aggregation. Duplicate counts use populated strings grouped by the named field. Orphan checks consider only non-null ObjectIds and use left joins. Missing and dangling values are separate categories. Different rows of this table can overlap.

| Aggregate | Count |
| --- | --- |
| users / all | 3 |
| users / admin | 1 |
| users / rider | 0 |
| users / kitchen | 1 |
| users / customer | 1 |
| users / encrypted | 0 |
| users / hashMissing | 0 |
| users / hasPassword | 3 |
| users / bcrypt | 3 |
| orders / all | 8 |
| orders / noKitchen | 2 |
| orders / noPin | 2 |
| orders / noPickup | 2 |
| orders / active | 5 |
| orders / deliveredNotPaid | 0 |
| orders / paidCancelled | 0 |
| orders / unverifiedDelivered | 1 |
| restaurants / available | 5 |
| restaurants / noOwner | 2 |
| restaurants / noGeo | 3 |
| dishes / available | 14 |
| dishes / noKitchen | 0 |
| deliverypartners / noUser | 3 |
| deliverypartners / active | 6 |
| deliverypartners / noGeo | 4 |
| orders.orderNumber.duplicateGroups | 0 |
| orders.paymentId.duplicateGroups | 0 |
| orders.checkoutKey.duplicateGroups | 0 |
| users.emailHash.duplicateGroups | 0 |
| users.phoneHash.duplicateGroups | 0 |
| dishes.slug.duplicateGroups | 0 |
| restaurants.branchCode.duplicateGroups | 0 |
| orders.restaurant.orphan | 3 |
| orders.user.orphan | 6 |
| orders.deliveryPartner.partnerId.orphan | 0 |
| deliverypartners.user.orphan | 4 |
| dishes.restaurant.orphan | 0 |
| restaurants.owner.orphan | 2 |
| users.deliveryPartnerId.orphan | 0 |
| users.restaurantId.orphan | 0 |

The row named unverifiedDelivered means a delivered status with a missing OTP verification timestamp. It cannot establish whether an earlier system verified handoff. No duplicate groups were found in the fields checked. Duplicates under different normalization or key versions remain possible. CN-DB-001 and CN-DB-002 require record-level owner review in a controlled environment.

## Schema ledger

| File | Model and registration | Index-related lines |
| --- | --- | --- |
| models/Address.js | Address L21 | No explicit declaration found |
| models/AuditEvent.js | AuditEvent L13 | 4 |
| models/Breadcrumb.js | Breadcrumb L11 | 8, 10 |
| models/Cart.js | Cart L16 | 5 |
| models/Category.js | Category L15 | 5, 6 |
| models/CheckoutAttempt.js | CheckoutAttempt L13 | 8, 11 |
| models/Coupon.js | Coupon L16 | 5 |
| models/DeliveryPartner.js | DeliveryPartner L42 | 41 |
| models/Dish.js | Dish L33 | 6, 31 |
| models/Dispatch.js | DispatchSettings L20, DeliveryOffer L21 | 17, 18, 19 |
| models/GeoPoint.js | Shared point validation | No explicit declaration found |
| models/OTPVerification.js | OTPVerification L22 | 20 |
| models/Order.js | Order L141 | 17, 80, 82, 136, 137, 138, 139, 140 |
| models/Payment.js | Payment L16 | No explicit declaration found |
| models/Restaurant.js | Restaurant L52 | 7, 51 |
| models/Review.js | Review L15 | No explicit declaration found |
| models/Session.js | Session L12 | 4, 6, 9 |
| models/User.js | User L165 | 17, 40, 43, 48, 51, 56, 59 |

Mongoose validators govern ordinary model writes. No collection-level validators were reported in B or C. Query updates, historical records and scripts need separate review. In B the observed emailHash index lacked the unique partial definition at `models/User.js:40–46`. C lacked both new hash indexes. Before changing indexes, compare the authorized database against schema declarations and check for conflicting values and key versions. Never assume auto-index creation has applied a missing definition.

## Query and connection analysis

B planner-only reads of the following shapes showed a blocking sort over a collection scan. No execution statistics or stress test was requested. The collections are tiny and the optimizer may rationally choose a scan. Treat the following as candidates for representative staging benchmarks.

| Shape | Observed stages | Candidate to evaluate |
| --- | --- | --- |
| Order status, newest first, limit 100 | SORT over COLLSCAN | status + descending createdAt, plus user or restaurant + createdAt for owner histories |
| Dish inStock, featured and rating order, limit 100 | SORT over COLLSCAN | inStock + isFeatured descending + rating descending, then query-specific search |
| User role, newest first, limit 100 | SORT over COLLSCAN | role + createdAt descending |

Geo indexes do exist on order pickup, order delivery, restaurant and partner locations. Preserve GeoJSON order and the partial unique activeRider constraint. `services/dispatch.js:18–45` uses a selected geo index and fresh location criteria. A larger performance risk is unbounded histories and repeated filtering in dispatch (CN-PERF-001).

`server.js:129–144` coalesces initial connections and resets a rejected promise. Subsequent health checks use connection state. The resolved promise stays cached, so test driver recovery after a later disconnect. `config/db.js:19–35` restricts the in-memory fallback outside production. Avoid invoking non-production startup with a remote write-capable database (CN-DB-003).

## Recovery gate

No local .cnbackup archive was found. Cloud snapshot state, recovery objectives and actual restore permissions are unknown. The utility at `scripts/backup.js:12–78` handles encrypted files and a separate recovery destination. No backup, restore, seed or migration was run. After approval, verify key recovery, restore a protected snapshot into an empty target, reconcile aggregate counts and index definitions, then rehearse any migration and its reversal there. See [Atlas backup guidance](https://www.mongodb.com/docs/atlas/backup/cloud-backup/overview/) and M03.

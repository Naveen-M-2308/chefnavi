# Performance baseline and comparison

CHEFNAVI · Phase 01 · 27 December 2026 IST · Local working tree at `5ec1a2d` plus uncommitted changes

[Summary](FINAL_ANALYSIS_REPORT.md) · [Manual actions](MANUAL_ACTIONS_REQUIRED.md) · [Issue register](COMPLETE_ISSUE_REGISTER.md)

## What was measured

Two different builds are involved. Public anonymous Chrome checks and Lighthouse 13.9.1 ran against the [live storefront](https://chefnavi.vercel.app/). Local bundle figures are from Vite 6.4.6 using a separate output directory. Public and local entry filenames differed. The public menu was empty, so these measurements omit a representative catalog, map session and complete checkout.

## Public laboratory results

Single run per preset. The prior figures come from `audit/FINAL_PERFORMANCE_REPORT.md:3–17` dated December 26. CPU, networks, test clients, cache state, catalog content and deployments may differ. The arithmetic changes are descriptive. They cannot establish improvements attributable to specific code changes.

| Preset | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile, prior | 63 | 88 | 77 | 83 | 6.50 s | 0.002 | 310 ms |
| Mobile, current | 85 | 100 | 100 | 100 | 3.94 s | 0.00153 | 12 ms |
| Desktop, prior | 69 | 89 | 77 | 83 | 2.90 s | 0.001 | 30 ms |
| Desktop, current | 97 | 100 | 100 | 100 | 1.19 s | 0.00100 | 0 ms |

Mobile performance was 22 points higher and desktop 28 points higher. Mobile LCP remains a priority, CN-PERF-002. An automated accessibility score of 100 does not resolve the unweighted label/content mismatch check or the order history keyboard gap. SEO measures the public entry and does not prove that useful menu content is indexable.

| Lighthouse diagnostic | Mobile | Desktop |
| --- | --- | --- |
| first-contentful-paint (ms) | 2,141.834 | 721.072 |
| largest-contentful-paint (ms) | 3,939.841 | 1,185.514 |
| speed-index (ms) | 2,793.078 | 948.667 |
| total-blocking-time (ms) | 12 | 0 |
| interactive (ms) | 3,991.988 | 1,185.514 |
| bootup-time (ms) | 296.66 | 86.165 |
| mainthread-work-breakdown (ms) | 1,767.208 | 499.136 |
| server-response-time (ms) | 69 | 76 |

Boot-up time estimates script evaluation and parsing work. Main-thread work includes more than React. Lighthouse flagged image delivery, LCP resource discovery, network dependency chains, render blocking and unused JavaScript on both presets. The unused-JavaScript opportunity showed 420 ms mobile and 100 ms desktop in these runs. These estimates may overlap.

**Field INP, field LCP and field CLS are UNKNOWN.** There were no representative real-user samples. TBT is a lab diagnostic. Compare future field data at the 75th percentile with the [Web Vitals guidance](https://web.dev/articles/vitals) of LCP at most 2.5 s, INP at most 200 ms and CLS at most 0.1. Avoid treating one Lighthouse run as field compliance.

## Network transfer in the public run

| Type | Mobile requests | Mobile bytes | Desktop requests | Desktop bytes |
| --- | --- | --- | --- | --- |
| total | 18 | 724996 | 18 | 725723 |
| script | 4 | 472979 | 4 | 473028 |
| image | 3 | 143279 | 3 | 143256 |
| font | 3 | 87510 | 3 | 88225 |
| stylesheet | 3 | 17964 | 3 | 17931 |
| document | 2 | 2295 | 2 | 2295 |
| other | 3 | 969 | 3 | 988 |
| media | 0 | 0 | 0 | 0 |
| third-party | 9 | 543652 | 9 | 544343 |

Third-party traffic overlaps the resource types and accounted for roughly 75% of mobile transfer. Three images together used about 143 kB. Browser entry checks at widths of 390 and 1366 saw no horizontal overflow, page errors or console errors. The checked-in public logo files are 230,642 bytes for JPG and 1,424 for WebP. Their disk sizes do not establish which assets were downloaded. Remote dish photography remains unmeasured.

## Local generated assets

The build transformed 204 modules and finished with a chunk-size warning above 500 kB. The main JavaScript entry measured 354.12 kB raw and 115.12 kB gzip versus the earlier report's 393.00 and 126.53 kB. The map renderer is the largest lazy asset. `vite.config.js:5–9` groups Leaflet, realtime and React. See [frontend review](FRONTEND_AUDIT.md) for the import graph.

| Artifact class | Raw bytes | Gzip bytes |
| --- | --- | --- |
| .js | 1835476 | 532469 |
| .css | 140560 | 31451 |
 
All generated chunks are included in these sums. No single route necessarily downloads them all. Gzip is measured per asset. Public compression can differ.

| File in build/phase01-baseline-1227/assets | Raw bytes | Gzip bytes |
| --- | --- | --- |
| AdminLogin-CamFrYrR.js | 2659 | 1246 |
| AdminPanel-D6ZOBFu5.js | 38221 | 8887 |
| AuthModal-BMPwFEjE.js | 6303 | 2207 |
| CartDrawer-DNIp8IWr.js | 8249 | 3357 |
| ContactModal-CX8FZbO1.js | 1776 | 774 |
| DeliveryDashboard-BGJP0QOx.css | 6035 | 2081 |
| DeliveryDashboard-Doml9EFR.js | 18676 | 6906 |
| DishModal-BP4n3jSy.js | 1565 | 763 |
| EntranceMap-DUvr6K1P.js | 20655 | 8288 |
| index-68XsoVW9.js | 14412 | 3849 |
| index-B_HjFYw9.css | 28087 | 6608 |
| index-D2-SSYI1.js | 354121 | 115122 |
| leaflet-CIGW-MKW.css | 15607 | 6455 |
| leaflet-src-DPwu3BjG.js | 470 | 342 |
| LocationPicker-CpkmOipZ.js | 2941 | 1363 |
| LocationPicker-DwtMxTGt.css | 5437 | 1743 |
| maplibre-gl-H9PehrIa.js | 1045545 | 278318 |
| maplibre-gl-Qd5Q-NHC.css | 71339 | 10161 |
| maps-zdHhRoWp.js | 149699 | 43393 |
| OffersModal-BMJmKtjU.js | 1888 | 953 |
| openRouting-CBOf94TC.js | 7671 | 3413 |
| OrderNavigation-Bi-zkFKX.js | 17059 | 5963 |
| OrdersModal-Clf_A7HM.js | 9731 | 3622 |
| PartnerPortalModal-CMtKmia2.js | 9385 | 2882 |
| PopularGallery-D0fDpgPx.js | 1880 | 973 |
| ProfileModal-DSAkfWua.js | 8044 | 2542 |
| react-BpaniaUk.js | 12352 | 4339 |
| realtime-B5xA5RFy.js | 42067 | 13155 |
| RestaurantDashboard-lVjqvsKa.js | 16257 | 4659 |
| RouteMap-BJ0GVFAw.css | 11131 | 3241 |
| RouteMap-CvxpszHq.js | 13371 | 5154 |
| src-C-ItKUcY.js | 21533 | 5847 |
| Trip-BfAR8Cxe.js | 7648 | 3494 |
| Trip-Cn_zgpSV.css | 2924 | 1162 |
| useDeliveryEvents-CMi-BYNO.js | 1298 | 658 |

## API latency and cold-start limits

| Public anonymous path | HTTP | Elapsed ms | Observation |
| --- | --- | --- | --- |
| / | 200 | 834 | SPA shell |
| /api/health | 200 | 1638 | disconnected |
| /api/health/ready | 200 | 2726 | connected |
| /api/dishes | Timeout | 13,500 budget | No response in first CLI check |
| /api/restaurants | 200 | 4307 | 0 restaurants |
| /delivery | 200 | 11133 | SPA shell |
| /robots.txt | 200 | 1913 | text/plain |
| /sitemap.xml | 200 | 4564 | application/xml |

The first dishes request timed out. Subsequent public browser checks both received a successful empty list, with short browser timings around 96–97 ms. These browser samples and the slower command-line probes used different transport and cache conditions. The earlier document reported 2,480 ms for liveness and 2,406 ms for readiness. Here the two were 1,638 ms and 2,726 ms. Liveness can skip database initialization. There are no instance IDs, traces or logs to isolate cold start, DNS, network, cache and query time. Neither typical latency nor a timeout rate can be inferred. No volume testing was performed.

Later single direct GETs both succeeded with empty arrays. Dishes took 6,030 ms and restaurants took 1,163 ms. Both reported cache MISS. This distinguishes request variability from the repeatable absence of inventory.

## Cost drivers to measure next

1. **Data reads** — B's small dataset showed a collection scan and sort on selected planner-only reads. See [database review](DATABASE_AUDIT.md) for projections and limitations. A scan at low cardinality can be reasonable. Admin, restaurant and rider lists need bounded work as history grows, CN-PERF-001.
2. **React updates** — `src/components/OrdersModal.jsx:60–66,97–118`, `src/components/DeliveryDashboard.jsx:101–104,148–151` and `src/useDeliveryEvents.js:72–85` run overlapping refresh mechanisms. Test request count and rerenders per minute across tab visibility and reconnect before consolidation. No React commit profile, heap growth or measured leak is available.
3. **Maps** — Measure first tile and first route separately on WebGL and Leaflet. Monitor GPU frame rate, memory after reopening, location power use and route retries. The map chunk alone is over 1 MB uncompressed. The entry score does not measure its impact.
4. **Cache** — `vercel.json:5–10` declares immutable hashed assets for one year and a daily logo cache with a one-week stale window. Sample HTML revalidated. The restaurant catalog specified 60 seconds. Health had no-store. Observe freshness after a restaurant status change in preview.
5. **Next baseline** — Pin the preview revision, provider, dataset and test device. Use repeated mobile/desktop runs with populated menus, separate warm and initial requests, p50 and p95 with sample sizes, a real trip and a repeatable keyboard path. Compare payload, INP and time-to-route alongside successful checkout. No optimization was performed.

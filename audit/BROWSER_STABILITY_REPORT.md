# CHEFNAVI — Browser Test Stability Report (`REM-001`)

**File:** `tests/browser.test.js`  
**Date:** 2026-12-25  

---

## 1. Root Causes Identified
1. **Unawaited `/api/auth/session` Hydration:** `rolePage()` navigated with `waitUntil: 'domcontentloaded'` and immediately clicked `Kitchen`, occasionally racing with `App.jsx`'s `api.session()` fetch.
2. **External Script Blocking / Latency:** Third-party scripts (`accounts.google.com`, `checkout.razorpay.com`, `fonts.googleapis.com`) were not aborted in `rolePage()`, slowing page readiness.
3. **WebGL Context Error:** Headless Chrome on Windows emitted `webglcontextcreationerror` without software ANGLE flags (`--use-gl=angle --use-angle=swiftshader`).

## 2. Implemented Fixes (`tests/browser.test.js`)
- Added test-only software rendering flags (`--use-gl=angle`, `--use-angle=swiftshader`) to `chromium.launch`.
- Updated `rolePage()` to abort external Google/Razorpay/Fonts requests (preserving local API and OSM/Valhalla routing) and `Promise.all([tab.waitForResponse(r => r.url().includes('/api/auth/session') && r.ok()), tab.goto(...)])`.

## 3. Consecutive Run Verification (`task-501`)
Executed `node --test tests/browser.test.js` **3 consecutive times** (plus 1 full `npm test` run in `task-518`):
- **Run 1:** PASS (`58,890.68 ms`)
- **Run 2:** PASS (`54,482.55 ms`)
- **Run 3:** PASS (`63,699.29 ms`)
- **Full Suite (`task-518`):** PASS (`61,956.96 ms`)

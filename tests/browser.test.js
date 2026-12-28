const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { setup, origin } = require('./fixture');
const path = require('node:path');
const fs = require('node:fs');

test('Responsive rider site, GPS, routes, reconnection and handoff', { timeout: 300000 }, async t => {
  const { base, api, register, customer, prepareKitchen, admin } = await setup(t);
  const { createServer } = await import('vite');
  process.env.VITE_MAP_PROVIDER = 'open';
  const server = await createServer({
    server: { host: '127.0.0.1', port: 5197, open: false, hmr: false, watch: null, proxy: {
      '/api': { target: base, changeOrigin: true },
      '/socket.io': { target: base, ws: true },
    } },
    logLevel: 'error',
  });
  await server.listen();
  t.after(async () => { if (server.httpServer.listening) await server.close(); });
  const site = 'http://127.0.0.1:' + server.httpServer.address().port;
  const token = await register('browser');
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
  });
  t.after(async () => { if (browser.isConnected()) await browser.close(); });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: {
    latitude: origin.lat, longitude: origin.lng, accuracy: 7,
  } });
  await context.addCookies([{ name: 'cn_session', value: token, url: site, httpOnly: true, sameSite: 'Lax' }]);
  await context.route(/^https:\/\/(accounts\.google\.com|checkout\.razorpay\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, r => r.abort());
  const page = await context.newPage();
  const errors = [];
  const routeEnds = [];
  page.on('request', req => {
    if (req.url().includes('/route') && req.method() === 'POST') {
      const end = req.postDataJSON()?.locations?.at(-1);
      if (end) routeEnds.push([end.lon, end.lat]);
    }
  });
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(18000);
  const button = name => page.getByRole('button', { name, exact: true });
  const screenshot = async (name, tab = page) => {
    if (!process.env.CHEFNAVI_SCREENSHOTS) return;
    fs.mkdirSync(process.env.CHEFNAVI_SCREENSHOTS, { recursive: true });
    await tab.screenshot({ path: path.join(process.env.CHEFNAVI_SCREENSHOTS, name + '.png') });
  };
  try {
    await page.goto(site, { waitUntil: 'domcontentloaded' });
    await page.getByText(/GPS blocked/).first().waitFor();
    await context.grantPermissions(['geolocation'], { origin: site });
    await page.locator('.gps-status button').click();
    await page.getByText(/GPS ±7/).waitFor();
    await page.getByRole('switch').click();
    await page.getByText(/Listening for orders ready/).waitFor();
    await page.setViewportSize({ width: 1400, height: 850 });
    const { restaurantToken, restaurant } = await prepareKitchen(1.5);
    async function rolePage(account, mobile) {
      const tab = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1240, height: 850 },
        hasTouch: mobile, isMobile: mobile, permissions: ['geolocation'],
        geolocation: { latitude: 11.06, longitude: 76.99, accuracy: 6 } });
      tab.setDefaultTimeout(20000);
      tab.on('pageerror', err => errors.push(err.message));
      await tab.route(/^https:\/\/(accounts\.google\.com|checkout\.razorpay\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, r => r.abort());
      await tab.context().addCookies([{ name: 'cn_session', value: account, url: site, httpOnly: true, sameSite: 'Lax' }]);
      await Promise.all([
        tab.waitForResponse(r => r.url().includes('/api/auth/session') && r.ok()),
        tab.goto(site, { waitUntil: 'domcontentloaded' }),
      ]);
      return tab;
    }
    const tracking = await rolePage(customer, true);
    // Prove that a lookup outage cannot replace the customer's final tap with a city centroid or GPS fix.
    await tracking.route('**/api/maps/search', r => r.fulfill({ status: 503, json: { message: 'Test outage' } }));
    await tracking.locator('.dish-card .btn-primary').first().tap();
    await tracking.getByRole('button', { name: 'Cart', exact: true }).tap();
    await tracking.getByRole('button', { name: /Proceed to Checkout/ }).tap();
    await tracking.getByPlaceholder('Aarav Sharma').fill('Customer');
    await tracking.getByPlaceholder('+91 98765 43210').fill('9999999999');
    for (const [key, value] of Object.entries({ houseNumber: '22', floorNumber: 'Flat 3B',
      street: 'Market Road', city: 'Coimbatore', postalCode: '641006', landmark: 'Blue gate', deliveryInstructions: 'Ring once' })) {
      await tracking.locator('#checkout-form input[name=' + key + ']').fill(value);
    }
    await tracking.locator('#checkout-form select').last().selectOption('COD');
    const place = tracking.getByRole('button', { name: /Place Order/ });
    assert.ok(await place.isDisabled());
    await tracking.getByRole('button', { name: 'Pin Delivery Location' }).tap();
    const confirm = tracking.getByRole('button', { name: 'Confirm Delivery Location' });
    assert.ok(await confirm.isDisabled());
    await tracking.getByRole('button', { name: 'Use my GPS' }).tap();
    await tracking.locator('.entrance-dialog .pickup-dot').waitFor();
    await tracking.getByText(/11.060000, 76.990000/).waitFor();
    await tracking.locator('.entrance-dialog .delivery-pin-map').tap({ position: { x: 260, y: 200 } });
    await tracking.getByText(/Pin selected/).waitFor();
    const pinText = await tracking.locator('.entrance-bottom .entrance-row span').innerText();
    await tracking.locator('.entrance-dialog img.leaflet-tile-loaded').first().waitFor({ timeout: 8000 }).catch(() => {});
    await screenshot('entrance', tracking);
    await confirm.tap();
    await tracking.locator('.pin-confirmed').waitFor();
    await screenshot('checkout', tracking);
    const [created] = await Promise.all([
      tracking.waitForResponse(res => res.url().endsWith('/api/orders') && res.request().method() === 'POST'), place.tap(),
    ]);
    assert.equal(created.status(), 201);
    const { order } = await created.json();
    const chosen = created.request().postDataJSON().deliveryLocation;
    assert.equal(chosen.selectionMethod, 'map_click');
    assert.notDeepEqual(chosen.coordinates, [76.99, 11.06]);
    assert.ok(pinText.includes(chosen.coordinates.slice().reverse().map(v => v.toFixed(6)).join(', ')));
    assert.deepEqual(order.deliveryLocation.coordinates, chosen.coordinates);
    assert.deepEqual(order.customerLocation, { lat: chosen.coordinates[1], lng: chosen.coordinates[0] });
    await tracking.locator('.modal').getByRole('button', { name: 'Track Order' }).tap();
    await tracking.locator('.status-pill[aria-live]').filter({ hasText: 'Placed' }).waitFor();
    const kitchen = await rolePage(restaurantToken, false);
    await kitchen.getByRole('button', { name: /Kitchen/ }).click();
    await kitchen.getByRole('button', { name: /Incoming Orders/ }).click();
    const row = kitchen.locator('tr').filter({ hasText: order.orderNumber });
    await row.getByText('Accept & Prepare').click();
    await row.getByText('Ready for Pickup').click();
    await row.getByText(/Pickup OTP:/).first().waitFor();
    const pickupOtp = (await row.innerText()).match(/Pickup OTP:\s*(\d{4})/)[1];
    await page.bringToFront();
    await page.locator('.rider-offer').first().waitFor();
    assert.equal(await page.locator('.rider-offer').count(), 1);
    await screenshot('rider-desktop');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.rider-drag').click();
    await page.locator('.rider-drag').click();
    await page.locator('.rider-sheet.expanded').waitFor();
    await page.locator('.rider-sheet').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const accept = await page.locator('.rider-offer .rider-primary').boundingBox();
    assert.ok(accept.y + accept.height <= (await page.locator('.rider-tabs').boundingBox()).y);
    await screenshot('rider-mobile');
    await page.locator('.rider-offer .rider-trip').click();
    await page.locator('dialog[open]').getByText(/Delivery area/).waitFor();
    await button('Back to dashboard').click();
    await page.getByRole('button', { name: /Accept Order/ }).click();
    await page.locator('dialog[open]').waitFor();
    await page.locator('.cn-summary').waitFor();
    await screenshot('pickup-route');
    assert.deepEqual(routeEnds.at(-1), [...restaurant.geo.coordinates]);
    await button('Start').click();
    await page.locator('.cn-next').waitFor();
    await row.getByText('Rider approaching').click();
    await row.locator('.trip-rider').waitFor();
    assert.equal(await row.locator('.trip-stop.drop').count(), 0);
    await kitchen.close();
    await button('Overview of route').click();
    await button('Re-center').click();
    const rerouted = page.waitForResponse(response => response.url().includes('/route') && response.request().method() === 'POST' && response.ok(), { timeout: 35000 });
    // Age the simulated rider's previous sample to account for the distance between test stops.
    const elapseTrip = () => require('../models/DeliveryPartner').updateMany({ status: 'On Delivery' },
      { $set: { lastFix: new Date(Date.now() - 300000) } });
    await elapseTrip();
    await context.setGeolocation({ latitude: origin.lat, longitude: origin.lng + 0.02, accuracy: 8 });
    await rerouted;
    await page.waitForFunction(() => !/Off route|Rerouting/.test(document.querySelector('.cn-next')?.innerText || ''), null, { timeout: 30000 });
    await context.setGeolocation(null);
    await page.getByText('GPS paused').waitFor();
    await elapseTrip();
    await context.setGeolocation({ latitude: origin.lat + 0.013, longitude: origin.lng, accuracy: 10 });
    if (await page.locator('.cn-status button').first().isVisible()) await page.locator('.cn-status button').first().click({ timeout: 1500 }).catch(() => {});
    await page.getByText('GPS paused').waitFor({ state: 'hidden' });
    await context.setOffline(true);
    await context.setOffline(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const arrive = button('Arrived at Restaurant').first();
    const pickupInput = page.getByPlaceholder('Pickup OTP');
    await arrive.or(pickupInput).first().waitFor();
    if (!await pickupInput.isVisible()) await arrive.click();
    await page.getByPlaceholder('Pickup OTP').fill(pickupOtp);
    await button('Confirm Pickup').click();
    await page.locator('.cn-endpoints').getByText(/Market Road/).waitFor();
    await page.locator('.cn-summary').waitFor();
    assert.deepEqual(routeEnds.at(-1), chosen.coordinates);
    await button('Start').click();
    await page.locator('.cn-next').waitFor();
    assert.equal(page.url(), site + '/');
    assert.equal(context.pages().length, 1);
    assert.match(await page.locator('.cn-final-address').innerText(), /Flat 3B.*Market Road.*Blue gate/);
    await page.locator('.cn-final-address button').click();
    await page.locator('.cn-final-address').getByText(/Ring once/).waitFor();
    await screenshot('customer-navigation');
    await tracking.locator('.trip-map-host .trip-rider').waitFor();
    await tracking.getByRole('button', { name: /Show live directions/ }).click();
    await tracking.locator('.cn-tracker strong').waitFor();
    if (process.env.CHEFNAVI_SCREENSHOTS) await tracking.screenshot({
      path: path.join(process.env.CHEFNAVI_SCREENSHOTS, 'customer-tracking.png'),
    });
    await elapseTrip();
    await context.setGeolocation({ latitude: chosen.coordinates[1], longitude: chosen.coordinates[0], accuracy: 6 });
    await page.locator('.cn-next').getByText('Nearby').waitFor();
    await tracking.locator('.cn-tracker').getByText('Rider nearby').waitFor();
    await screenshot('at-customer');
    await button('Delivery').click();
    await button('Arrived at Customer').click();
    const state = tracking.locator('.status-pill[aria-live]');
    await state.filter({ hasText: 'Arrived at Customer' }).waitFor();
    const code = await tracking.locator('.success-banner .success-banner strong').innerText();
    assert.match(code, /^\d{4}$/);
    await page.getByPlaceholder('Delivery OTP').fill(code);
    await button('Verify Delivery OTP').click();
    await page.getByRole('checkbox').check();
    await button('Complete Delivery').click();
    await page.getByText(/Delivered #/).first().waitFor();
    await state.filter({ hasText: 'Delivered' }).waitFor();
    assert.equal(await tracking.locator('.cn-tracker').count(), 0);
    await tracking.getByRole('button', { name: 'Replay', exact: true }).click();
    await tracking.getByRole('slider', { name: 'Trip position' }).waitFor();
    await tracking.getByText('Order timeline', { exact: true }).click();
    await tracking.locator('.trip-log').getByText('Arriving nearby').waitFor();
    await tracking.close();
    await button('Earnings').click();
    await page.getByText('₹60 earned', { exact: false }).first().waitFor();
    assert.deepEqual(errors, []);
    assert.equal((await api(admin, 'GET', '/admin/dispatch')).orders.length, 0);
  } catch (err) {
    console.error('Browser errors', errors.slice(0, 4), (await page.locator('body').innerText()).slice(-680));
    throw err;
  } finally {
    await browser.close();
    await server.close();
  }
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { setup, origin } = require('./fixture');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const Partner = require('../models/DeliveryPartner');
const Breadcrumb = require('../models/Breadcrumb');

// Optionally exercise the exact branch saved on this developer's machine.
// Only two public GETs leave the fixture. All writes use the disposable DB.
async function useLocalMenu({ restaurant, payload }) {
  const read = async resource => {
    const res = await fetch('http://localhost:5173/api/' + resource, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    assert.equal(res.status, 200);
    return (await res.json())[resource];
  };
  const [restaurants, dishes] = await Promise.all([read('restaurants'), read('dishes')]);
  const branch = restaurants.find(r => r.branchCode === 'CN-9955' && r.name === 'DHEERAN');
  assert.ok(branch?.deliveryAvailable && branch.isOpen, 'DHEERAN needs an open branch with a confirmed entrance');
  const { lat, lng, formattedAddress } = branch.pickupLocation;
  assert.deepEqual(branch.geo.coordinates, [lng, lat]);
  const menu = dishes.filter(d => d.restaurant === branch._id && d.inStock && d.deliveryAvailable);
  const dish = menu.find(d => d.name === 'Truffle Saffron Risotto Bowl') || menu[0];
  assert.ok(dish);
  restaurant.set({ name: branch.name, branchCode: branch.branchCode, address: branch.address,
    city: branch.city, pickupLocation: { lat, lng, formattedAddress } });
  await restaurant.save();
  await Dish.updateOne({ _id: payload.items[0].dishId }, { $set: { name: dish.name, price: dish.price } });
  return dish.name;
}

const far = [77.2856, 10.9914];
const doorstep = [76.99123456, 11.06123456];
const local = process.env.CHEFNAVI_LOCAL_MENU === '1';
const desktop = process.env.CHEFNAVI_MAPLIBRE === '1';
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
async function enterPin(page, [lon, lat], confirm) {
  await page.getByLabel('Search address').fill(lat + ', ' + lon);
  await button(page, 'Search map').click();
  await button(page, confirm).click();
}

test((local ? 'DHEERAN' : 'Test kitchen') + ' manual pin beyond 30 km, both road routes and COD handoff',
  { timeout: 210000 }, async t => {
  const { base, api, customer, prepareKitchen, register, online, checkout } = await setup(t);
  const kitchen = await prepareKitchen(1);
  const dish = local ? await useLocalMenu(kitchen) : 'Rice';
  const { restaurant, restaurantToken } = kitchen;
  const pickup = [...restaurant.geo.coordinates];
  const token = await register('manual-rider');
  const { createServer } = await import('vite');
  const vite = await createServer({
    define: { 'import.meta.env.VITE_MAP_PROVIDER': JSON.stringify('open'), 'import.meta.env.VITE_VALHALLA_URL': JSON.stringify('') },
    server: { host: '127.0.0.1', port: 5191, open: false, hmr: false, watch: null, proxy: {
      '/api': { target: base, changeOrigin: true }, '/socket.io': { target: base, ws: true },
    } }, logLevel: 'error',
  });
  await vite.listen();
  t.after(() => vite.close());
  const site = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true,
    args: desktop ? ['--use-gl=angle', '--use-angle=swiftshader'] : ['--disable-webgl'] });
  t.after(() => browser.close());
  const errors = [];
  async function signedIn(account, route) {
    const page = await browser.newPage({ viewport: { width: route === '/delivery' && !desktop ? 390 : 1250, height: 844 },
      permissions: ['geolocation'], geolocation: { latitude: origin.lat, longitude: origin.lng, accuracy: 100000 } });
    page.on('pageerror', err => errors.push(err.message));
    page.setDefaultTimeout(22000);
    await page.context().addCookies([{ name: 'cn_session', value: account, url: site, httpOnly: true }]);
    await page.route('**/*', r => {
      const url = r.request().url();
      const tile = (desktop || process.env.CHEFNAVI_SCREENSHOTS) && (url.startsWith('https://tile.openstreetmap.org/') ||
        url.startsWith('https://tiles.openfreemap.org/'));
      return url.startsWith(site + '/') || tile ? r.continue() : r.abort();
    });
    await page.goto(site + route, { waitUntil: 'domcontentloaded' });
    return page;
  }
  const tracking = await signedIn(customer, '/');
  await tracking.route('**/api/maps/search', r => r.fulfill({ status: 503, json: { message: 'Test lookup outage' } }));
  await tracking.locator('.dish-card').filter({ hasText: dish }).locator('.btn-primary').first().click();
  await button(tracking, 'Cart').click();
  await button(tracking, /Proceed to Checkout/).click();
  await tracking.getByPlaceholder('Aarav Sharma').fill('Test Customer');
  await tracking.getByPlaceholder('+91 98765 43210').fill('9999999999');
  for (const [key, value] of Object.entries({ houseNumber: '22', floorNumber: 'Flat 3B', street: 'Market Road',
    city: 'Coimbatore', postalCode: '641006', landmark: 'Blue gate', deliveryInstructions: 'Ring once' })) {
    await tracking.locator('#checkout-form input[name=' + key + ']').fill(value);
  }
  await tracking.locator('#checkout-form select').last().selectOption('COD');
  await button(tracking, 'Pin Delivery Location').click();
  await enterPin(tracking, doorstep, 'Confirm Delivery Location');
  const [created] = await Promise.all([
    tracking.waitForResponse(res => res.url().endsWith('/api/orders') && res.request().method() === 'POST'),
    button(tracking, /Place Order/).click(),
  ]);
  assert.equal(created.status(), 201);
  const { order } = await created.json();
  assert.deepEqual(order.deliveryLocation.coordinates, doorstep);
  const placed = await Order.findById(order._id).lean();
  assert.equal(String(placed.restaurant), restaurant.id);
  assert.deepEqual(placed.pickupLocation.coordinates, pickup);
  assert.equal(placed.items[0].name, dish);
  t.diagnostic(restaurant.name + ' · ' + dish + ' · COD ₹' + order.total + ' · exact entrance pins saved');
  await tracking.locator('.modal').getByRole('button', { name: 'Track Order' }).click();
  const owner = await signedIn(restaurantToken, '/restaurant');
  await button(owner, /Incoming Orders/).click();
  const row = owner.locator('tr').filter({ hasText: order.orderNumber });
  await row.getByText('Accept & Prepare').click();
  const rider = await signedIn(token, '/delivery');
  const click = name => button(rider, name).click();
  async function waitForRoadMap(tab = rider) {
    // Markers are DOM elements and can appear before a single road has rendered.
    // Inspect the actual WebGL canvas area for both the route and the basemap.
    const map = tab.locator('.cn-map-canvas');
    const timeout = Date.now() + 25000;
    let counts;
    while (Date.now() < timeout) {
      const image = await map.screenshot({ timeout: 8000 });
      counts = await tab.evaluate(async encoded => {
        const bytes = Uint8Array.fromBase64(encoded);
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let line = 0, background = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (Math.abs(data[i] - 37) < 6 && Math.abs(data[i+1] - 99) < 6 && Math.abs(data[i+2] - 235) < 6) line++;
          if (data[i] < 230 && data[i+1] > 140) background++;
        }
        return { line, background };
      }, image.toString('base64'));
      if (counts.line > 450 && counts.background > 20000) {
        const engine = await map.locator('.maplibregl-canvas').count() ? 'MapLibre' : 'Leaflet fallback';
        t.diagnostic(engine + ' · road map and route visible');
        return;
      }
      await tab.waitForTimeout(650);
    }
    if (tab === rider) await capture('map-timeout');
    throw Error('Desktop map did not paint both the route and roads. Pixel counts ' + JSON.stringify(counts));
  }
  async function capture(name) {
    if (!process.env.CHEFNAVI_SCREENSHOTS) return;
    if (desktop && name === 'manual-offer') await rider.waitForTimeout(1600);
    if (!desktop) await rider.locator('.leaflet-tile-loaded').first().waitFor({ timeout: 4500 }).catch(() => {});
    await rider.screenshot({ path: require('node:path').join(process.env.CHEFNAVI_SCREENSHOTS, name + '.png') });
  }
  await rider.locator('.gps-status').getByText(/100000 m/).waitFor();
  await click('Pin my location manually');
  await enterPin(rider, far, 'Use pin & go online');
  await rider.getByText(/Listening for orders ready/).waitFor();
  await rider.reload({ waitUntil: 'domcontentloaded' });
  await rider.locator('.gps-status').getByText(/Manual pin/).waitFor();
  await row.getByText('Ready for Pickup').click();
  await row.getByText(/Pickup OTP:/).first().waitFor();
  const pickupOtp = (await row.innerText()).match(/Pickup OTP:\s*(\d{4})/)[1];
  await rider.locator('.rider-offer').waitFor();
  const dashboard = () => api(token, 'GET', '/delivery/me/dashboard');
  const dash = await dashboard();
  assert.equal(dash.config.radiusKm, 0);
  assert.equal(dash.partner.locationSource, 'manual');
  assert.deepEqual(dash.partner.geo.coordinates, far);
  assert.equal(dash.partner.geo.accuracy, undefined);
  const [offer] = dash.availableOrders;
  assert.equal(offer._id, order._id);
  assert.ok(offer.pickupMeters > 30000);
  assert.equal(offer.deliveryLocation, undefined);
  await capture('manual-offer');
  t.diagnostic('Manual pin restored · offer at ' + (offer.pickupMeters / 1000).toFixed(2) + ' km straight line');
  async function leg(action, start, end) {
    const [res] = await Promise.all([
      rider.waitForResponse(r => r.url().endsWith('/api/maps/route') && r.request().method() === 'POST'),
      click(action),
    ]);
    assert.equal(res.status(), 200);
    const path = res.request().postDataJSON().locations.map(({ lat, lon }) => [lon, lat]);
    assert.deepEqual(path, [start, end]);
    const { trip, provider } = await res.json();
    assert.ok(trip.summary.length > 0 && trip.legs[0].maneuvers.length > 0);
    t.diagnostic((provider || 'Valhalla') + ' road route · ' + trip.summary.length.toFixed(2) + ' km · ' + trip.legs[0].maneuvers.length + ' steps');
    await rider.locator('.cn-summary').waitFor();
    if (!desktop) await rider.locator('.cn-map-canvas .leaflet-overlay-pane path').first().waitFor();
    if (desktop) await waitForRoadMap();
    await capture(end === pickup ? 'manual-pickup' : 'manual-drop');
    await click('Start');
    await rider.locator('.cn-next').waitFor();
    assert.equal(rider.url(), site + '/delivery');
    assert.equal(rider.context().pages().length, 1);
  }
  await leg(/Accept Order/, far, pickup);
  const active = (await dashboard()).orders[0];
  assert.deepEqual(active.pickupLocation.coordinates, pickup);
  assert.deepEqual(active.deliveryLocation.coordinates, doorstep);
  assert.equal(active.deliveryStatus, 'Going to Restaurant');
  await click('Pickup');
  await click('Arrived at Restaurant');
  await rider.getByPlaceholder('Pickup OTP').fill(pickupOtp);
  await leg('Confirm Pickup', pickup, doorstep);
  assert.match(await rider.locator('.cn-final-address').innerText(), /Flat 3B.*Market Road.*Blue gate/);
  await click('Delivery');
  await click('Arrived at Customer');
  const state = tracking.locator('.status-pill[aria-live]');
  await state.filter({ hasText: 'Arrived at Customer' }).waitFor();
  const code = await tracking.locator('.success-banner .success-banner strong').innerText();
  assert.match(code, /^\d{4}$/);
  await rider.getByPlaceholder('Delivery OTP').fill(code);
  await click('Verify Delivery OTP');
  await rider.getByRole('checkbox').check();
  await click('Complete Delivery');
  await rider.getByText(/Delivered #/).first().waitFor();
  await state.filter({ hasText: 'Delivered' }).waitFor();
  await click('Earnings');
  await rider.getByText(/₹60 earned/).first().waitFor();
  const final = await Order.findById(order._id).lean();
  assert.equal(final.status, 'Delivered');
  assert.equal(final.paymentStatus, 'Paid');
  assert.equal(final.payout, 60);
  assert.equal(final.travelledMeters, 0);
  assert.equal(await Breadcrumb.countDocuments(), 0);
  assert.equal(await Order.countDocuments(), 1);
  assert.deepEqual(errors, []);
  t.diagnostic('Both OTPs verified · delivered once · COD recorded · ₹60 test earnings · zero fabricated GPS samples');

  await t.test('Start on an already accepted order with weak GPS opens a tappable map and resumes guidance', async () => {
    await rider.close();
    const another = await register('existing-order');
    const { order: next } = await checkout(2);
    await online(another);
    assert.ok((await api(another, 'GET', '/delivery/me/dashboard')).availableOrders.some(o => o._id === next._id));
    await api(another, 'POST', '/delivery/me/orders/' + next._id + '/accept');
    const page = await signedIn(another, '/delivery');
    const dialog = page.locator('.cn-navigation');
    await dialog.getByText(/100000 m/).waitFor();
    await button(page, 'Start').click();
    const map = page.locator(desktop ? '.entrance-dialog .maplibregl-canvas' : '.entrance-dialog .leaflet-container');
    await map.click({ position: { x: 158, y: 225 } });
    await page.getByText(/Confirm your current position/).waitFor();
    const [route] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/maps/route') && r.ok()),
      button(page, 'Use this pin').click(),
    ]);
    await dialog.locator('.cn-next').waitFor();
    if (desktop) {
      await button(page, 'Overview of route').click();
      await waitForRoadMap(page);
    } else await dialog.locator('.cn-map-canvas .leaflet-overlay-pane path').first().waitFor();
    const { partner, orders } = await api(another, 'GET', '/delivery/me/dashboard');
    const start = route.request().postDataJSON().locations[0];
    assert.deepEqual(partner.geo.coordinates, [start.lon, start.lat]);
    assert.equal(orders[0].deliveryStatus, 'Going to Restaurant');
    assert.equal(partner.locationSource, 'manual');
    await page.context().setGeolocation({ latitude: origin.lat, longitude: origin.lng, accuracy: 8 });
    await dialog.getByRole('button', { name: 'Use GPS' }).click();
    await dialog.locator('.cn-pin-origin').waitFor({ state: 'hidden' });
    const resumed = await api(another, 'GET', '/delivery/me/dashboard');
    assert.equal(resumed.partner.locationSource, 'gps');
    assert.equal(resumed.orders[0].travelledMeters, 0);
    assert.equal(resumed.orders[0].riderLocation.accuracy, 8);
    assert.deepEqual(errors, []);
  });
});

test('Manual positions have a separate lifetime and cannot generate GPS telemetry', async t => {
  const { api, register, checkout } = await setup(t);
  const { order } = await checkout(1);
  const token = await register('manual-location');
  const pin = (lat, lng, status = 200) => api(token, 'PATCH', '/delivery/me/status', { online: true, source: 'manual', lat, lng }, status);
  await pin(92, 76, 400);
  await pin(null, null, 400);
  const { partner } = await pin(far[1], far[0]);
  const dash = () => api(token, 'GET', '/delivery/me/dashboard');
  await Partner.updateOne({ _id: partner._id }, { lastFix: new Date(Date.now() - 16 * 60000) });
  assert.equal((await dash()).eligible, false);
  await pin(far[1], far[0]);
  assert.equal((await dash()).availableOrders[0]._id, order._id);
  await api(token, 'PATCH', '/delivery/me/location', { source: 'manual', ...origin, timestamp: Date.now() }, 400);
  await api(token, 'PATCH', '/delivery/me/location', { ...origin, timestamp: Date.now() });
  assert.equal((await dash()).partner.locationSource, 'gps');
  assert.equal(await Breadcrumb.countDocuments(), 0);
});

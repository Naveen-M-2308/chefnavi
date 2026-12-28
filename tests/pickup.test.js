const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright-core');
const { setup, deliveryLocation, origin } = require('./fixture');
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');
const { distance } = require('../models/GeoPoint');

const profile = '/restaurants/me/profile';
const entrance = { lat: 11.02123456, lng: 76.96123456, formattedAddress: 'Kitchen gate, Market Road' };

test('Pickup eligibility follows the dish restaurant through checkout, dispatch and acceptance', { timeout: 90000 }, async t => {
  const { prepareKitchen, api, admin, customer, online, register } = await setup(t);
  const { restaurant, restaurantToken, payload } = await prepareKitchen(1);
  const other = await prepareKitchen(2);
  const adminPath = '/admin/restaurants/' + restaurant.id;
  const read = async () => (await api(restaurantToken, 'GET', '/restaurants/me/dashboard')).restaurant;
  const dish = async () => (await api(null, 'GET', '/dishes/' + payload.items[0].dishId)).dish;
  const update = (pickupLocation, status = 200) => api(restaurantToken, 'PUT', profile, { pickupLocation }, status);

  await t.test('missing pickup blocks quotes and orders even with a valid customer pin and a different submitted kitchen', async () => {
    await update(null);
    assert.equal((await read()).pickupLocation, null);
    assert.equal((await dish()).deliveryAvailable, false);
    const menu = await api(null, 'GET', '/dishes');
    assert.equal(menu.dishes.find(d => d.restaurant === restaurant.id).deliveryAvailable, false);
    assert.equal(menu.dishes.find(d => d.restaurant === other.restaurant.id).deliveryAvailable, true);
    for (const url of ['/orders/quote', '/orders']) {
      const result = await api(customer, 'POST', url, { ...payload, restaurant: other.restaurant.id, pickupLocation: entrance }, 409);
      assert.equal(result.code, 'PICKUP_UNAVAILABLE');
      assert.ok(result.message.includes(restaurant.name));
    }
    await api(customer, 'POST', '/orders', { ...payload, items: [...payload.items, ...other.payload.items] }, 400);
    assert.equal(await Order.countDocuments(), 0);
  });

  await t.test('reject invalid, partial, reversed, outside-area and conflicting pickup coordinates', async () => {
    for (const invalid of [{ lat: null, lng: null }, { lat: 10 }, { lat: 91, lng: 77 }, { lat: 11, lng: 181 },
      { coordinates: [11, 77] }, { lat: 0, lng: 0 }, { lat: 19, lng: 73 }]) await update(invalid, 400);
    await api(admin, 'PUT', adminPath, { pickupLocation: entrance, geo: { type: 'Point', coordinates: [77, 11] } }, 400);
    await api(customer, 'PUT', profile, { pickupLocation: entrance }, 403);
    assert.equal((await read()).pickupLocation, null);
  });

  await t.test('admin and owner save both formats, retain full precision and preserve the business address', async () => {
    await api(admin, 'PUT', adminPath, { geo: { type: 'Point', coordinates: [77, 11] } });
    assert.equal((await read()).pickupLocation.lat, 11);
    await update(entrance);
    const saved = await read();
    assert.deepEqual(saved.pickupLocation, entrance);
    assert.deepEqual(saved.geo.coordinates, [entrance.lng, entrance.lat]);
    assert.equal(saved.address, restaurant.address);
    assert.equal((await dish()).deliveryAvailable, true);
    await update({ lat: 0, lng: 0 }, 400);
    assert.deepEqual((await read()).pickupLocation, entrance);
    await Restaurant.updateOne({ _id: restaurant.id }, { $unset: { geo: 1 } });
    assert.equal((await dish()).deliveryAvailable, true);
    await api(customer, 'POST', '/orders/quote', payload);
    await update(entrance);
    await Restaurant.updateOne({ _id: restaurant.id }, { $unset: { pickupLocation: 1 } });
    assert.equal((await read()).pickupLocation.lng, entrance.lng);
    await api(customer, 'POST', '/orders/quote', payload);
    await update(entrance);
    await api(admin, 'PUT', adminPath, { applicationStatus: 'suspended' });
    assert.equal((await dish()).deliveryAvailable, false);
    await api(customer, 'POST', '/orders', payload, 409);
    await api(admin, 'PUT', adminPath, { applicationStatus: 'approved' });
  });

  await t.test('customer validation, idempotency, address and distance through rider self-accept', async () => {
    for (const coordinates of [[11, 77], [0, 0], [181, 10], [76, 91]]) {
      await api(customer, 'POST', '/orders', { ...payload, deliveryLocation: { ...deliveryLocation, coordinates } }, 400);
    }
    const expected = Math.round(distance({ coordinates: [entrance.lng, entrance.lat] }, deliveryLocation));
    assert.equal((await api(customer, 'POST', '/orders/quote', payload)).deliveryMeters, expected);
    const body = { ...payload, clientOrderId: randomUUID(), restaurantId: other.restaurant.id };
    const submit = () => api(customer, 'POST', '/orders', body, 201);
    const [{ order }, retry] = await Promise.all([submit(), submit()]);
    assert.equal(order._id, retry.order._id);
    assert.equal(await Order.countDocuments(), 1);
    assert.equal(order.restaurant, restaurant.id);
    assert.equal(order.deliveryMeters, expected);
    for (const status of ['Preparing', 'Out for Delivery']) {
      await api(restaurantToken, 'PATCH', '/restaurants/me/orders/' + order._id, { status });
    }
    const rider = await register('pickup-test');
    await online(rider);
    const { availableOrders } = await api(rider, 'GET', '/delivery/me/nearby');
    assert.equal(availableOrders.length, 1);
    assert.ok(availableOrders[0].pickupMeters < 1000);
    assert.equal(availableOrders[0].deliveryLocation, undefined);
    assert.equal(Math.round(availableOrders[0].deliveryMeters), expected);
    await api(rider, 'POST', '/delivery/me/orders/' + order._id + '/accept', {});
    const active = (await api(rider, 'GET', '/delivery/me/active')).order;
    assert.deepEqual(active.pickupLocation.coordinates, [entrance.lng, entrance.lat]);
    assert.equal(active.pickupLocation.formattedAddress, entrance.formattedAddress);
    assert.deepEqual(active.deliveryLocation.coordinates, deliveryLocation.coordinates);
    assert.match(active.customerInfo.address, /Market Road/);
    assert.equal(active.deliveryMeters, expected);
  });
});

test('Configured 30 km discovery and self-accept measure rider to pickup, never rider to customer', { timeout: 90000 }, async t => {
  const { checkout, register, admin, api, online } = await setup(t);
  const rider = await register('pickup-range');
  await api(admin, 'PUT', '/admin/dispatch', { radiusKm: 30, countdown: 60, payout: 60 });
  const edge = await checkout(30);
  const distant = await checkout(30.1);
  await online(rider);
  const { availableOrders } = await api(rider, 'GET', '/delivery/me/nearby');
  assert.deepEqual(availableOrders.map(item => item._id), [edge.order._id]);
  assert.equal(Math.round(availableOrders[0].pickupMeters), 30000);
  await api(rider, 'POST', '/delivery/me/orders/' + distant.order._id + '/accept', {}, 409);
  await api(rider, 'POST', '/delivery/me/orders/' + edge.order._id + '/accept', {});
});

test('Restaurant picker saves search, GPS and dragged pins, refreshes the profile and unblocks an existing cart', { timeout: 120000 }, async t => {
  const { base, api, prepareKitchen, customer, admin } = await setup(t);
  const { restaurantToken } = await prepareKitchen(1);
  const { createServer } = await import('vite');
  const vite = await createServer({
    define: { 'import.meta.env.VITE_MAP_PROVIDER': JSON.stringify('open') },
    server: { host: '127.0.0.1', port: 5198, hmr: false, watch: null,
      proxy: { '/api': { target: base, changeOrigin: true }, '/socket.io': { target: base, ws: true } } },
    logLevel: 'error',
  });
  await vite.listen();
  t.after(() => vite.close());
  const site = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true, args: ['--disable-webgl'] });
  t.after(() => browser.close());
  const errors = [];
  async function pageFor(token) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'],
      geolocation: { latitude: origin.lat, longitude: origin.lng, accuracy: 5 } });
    page.setDefaultTimeout(15000);
    page.on('pageerror', err => errors.push(err.message));
    await page.context().addCookies([{ name: 'cn_session', value: token, url: site, httpOnly: true }]);
    await page.route('**/*', r => r.request().url().startsWith(site + '/') ? r.continue() : r.abort());
    return page;
  }
  const cart = await pageFor(customer);
  await cart.goto(site);
  await cart.locator('.dish-card .btn-primary').first().click();
  await api(restaurantToken, 'PUT', profile, { pickupLocation: null });
  await cart.getByRole('button', { name: 'Cart', exact: true }).click();
  await cart.getByRole('alert').filter({ hasText: 'Kitchen 1' }).waitFor();
  const proceed = cart.getByRole('button', { name: /Proceed to Checkout/ });
  assert.ok(await proceed.isDisabled());

  const owner = await pageFor(restaurantToken);
  await owner.route('**/api/maps/search', route => {
    const { q, lng, lat } = route.request().postDataJSON();
    const coordinates = q ? [entrance.lng, entrance.lat] : [lng + 0.00002, lat + 0.00002];
    return route.fulfill({ json: { places: [{ coordinates, state: 'Tamil Nadu',
      formattedAddress: q ? 'Market Road result' : 'Market Road entrance' }] } });
  });
  const click = name => owner.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const section = owner.getByRole('form', { name: 'Pickup entrance location' });
  await owner.goto(site + '/restaurant');
  await click('Set pickup entrance');
  await click('Pin pickup entrance');
  await owner.getByLabel('Search address').fill('Market Road');
  await click('Search map');
  await click('Market Road result');
  await owner.locator('.entrance-address').filter({ hasText: 'Market Road entrance' }).waitFor();
  await click('Confirm Pickup Location');
  await owner.getByLabel('Pickup address for riders').fill(entrance.formattedAddress);
  if (process.env.CHEFNAVI_SCREENSHOTS) {
    await section.screenshot({ path: require('node:path').join(process.env.CHEFNAVI_SCREENSHOTS, 'pickup-editor.png') });
  }
  await click('Save pickup entrance');
  await section.getByText('Saved', { exact: true }).waitFor();
  const read = async () => (await api(restaurantToken, 'GET', '/restaurants/me/dashboard')).restaurant.pickupLocation;
  assert.deepEqual(await read(), entrance);
  if (await proceed.isDisabled()) await cart.getByRole('button', { name: 'Check again' }).click();
  await cart.getByRole('alert').waitFor({ state: 'hidden' });
  assert.ok(await proceed.isEnabled());

  await owner.reload();
  await click(/Restaurant Profile/);
  await section.getByText(entrance.formattedAddress).waitFor();
  await click('Edit pickup pin');
  await click('Use my GPS');
  await owner.getByText(/11\.020000, 76\.960000/).waitFor();
  const marker = owner.locator('.leaflet-marker-icon.pickup-dot');
  await marker.waitFor();
  await owner.waitForTimeout(450);
  const box = await marker.boundingBox();
  await owner.mouse.move(box.x + 15, box.y + 15);
  await owner.mouse.down();
  await owner.mouse.move(box.x + 55, box.y + 15, { steps: 10 });
  await owner.mouse.up();
  await click('Confirm Pickup Location');
  await click('Save pickup entrance');
  await section.getByText('Saved', { exact: true }).waitFor();
  const moved = await read();
  assert.ok(moved.lng > origin.lng && moved.lng < origin.lng + 0.001);
  assert.ok(Math.abs(moved.lat - origin.lat) < 0.00001);
  assert.equal(moved.formattedAddress, 'Market Road entrance');
  await t.test('admin can configure a kitchen without a restaurant login', async () => {
    const branch = await Restaurant.create({ branchCode: 'NO-OWNER', name: 'Second kitchen', address: 'Market',
      city: 'Coimbatore', phone: '9999999999' });
    const panel = await pageFor(admin);
    await panel.setViewportSize({ width: 1280, height: 840 });
    await panel.route('**/api/maps/search', r => r.fulfill({ json: { places: [] } }));
    await panel.goto(site + '/admin');
    await panel.locator('.admin-nav-btn').filter({ hasText: 'Restaurants' }).click();
    const row = panel.getByRole('row').filter({ hasText: 'NO-OWNER' });
    await row.getByText('Pickup pin required').waitFor();
    await row.getByRole('button', { name: 'Edit' }).click();
    await panel.getByRole('button', { name: 'Pin pickup entrance' }).click();
    await panel.getByRole('button', { name: 'Use my GPS' }).click();
    await panel.getByText(/11\.020000, 76\.960000/).waitFor();
    await panel.getByRole('button', { name: 'Confirm Pickup Location' }).click();
    await panel.getByLabel('Pickup address for riders').fill('Market gate');
    await panel.getByRole('button', { name: 'Save pickup entrance' }).click();
    await panel.locator('.pickup-entrance').getByText('Saved', { exact: true }).waitFor();
    const saved = await Restaurant.findById(branch.id);
    assert.deepEqual([...saved.geo.coordinates], [origin.lng, origin.lat]);
    assert.equal(saved.pickupLocation.formattedAddress, 'Market gate');
    assert.deepEqual(await read(), moved);
  });
  assert.deepEqual(errors, []);
});

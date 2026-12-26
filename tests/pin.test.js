const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { setup } = require('./fixture');

test('Address picker switches to open maps, auto-fills the final pin and saves the same entrance', { timeout: 100000 }, async t => {
  const { base, customer, prepareKitchen, api } = await setup(t);
  await prepareKitchen(0.8);
  process.env.VITE_MAP_PROVIDER = 'google';
  process.env.VITE_GOOGLE_MAPS_API_KEY = 'test-placeholder';
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { port: 5199, host: '127.0.0.1', hmr: false, watch: null,
    proxy: { '/api': { target: base, changeOrigin: true }, '/socket.io': { target: base, ws: true } } }, logLevel: 'error' });
  await vite.listen();
  const site = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  t.after(async () => { await browser.close(); await vite.close(); });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  await page.context().addCookies([{ name: 'cn_session', value: customer, url: site, httpOnly: true }]);
  let googleRequested = false;
  await page.route('**/*', r => {
    const url = r.request().url();
    if (url.startsWith(site + '/')) return r.continue();
    if (url.startsWith('https://maps.googleapis.com/maps/api/js?')) {
      googleRequested = true;
      return r.fulfill({ contentType: 'text/javascript', body: 'window.gm_authFailure()' });
    }
    return r.abort();
  });
  // Reverse geocoders return the nearest building, never the authoritative entrance.
  await page.route('**/api/maps/search', async r => {
    const { lat, lng } = r.request().postDataJSON();
    const early = lat === 11.02;
    const place = { coordinates: [lng + 0.00005, lat + 0.00005], street: early ? 'Old Road' : 'Market Road',
      city: 'Coimbatore', district: 'Coimbatore', village: 'Ganapathy', state: 'Tamil Nadu', postalCode: '641006',
      formattedAddress: early ? 'Old Road' : 'Market Road, Ganapathy' };
    if (early) await new Promise(resolve => setTimeout(resolve, 850));
    await r.fulfill({ json: { places: [place] } });
  });
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  const tap = name => page.getByRole('button', { name, exact: typeof name === 'string' }).tap();
  await page.locator('.dish-card .btn-primary').first().tap();
  await tap('Cart');
  await tap(/Proceed to Checkout/);
  await tap('Pin Delivery Location');
  await page.locator('.entrance-dialog .maplibregl-map, .entrance-dialog .leaflet-container').waitFor();
  assert.ok(googleRequested);
  const search = async q => { await page.getByLabel('Search address').fill(q); await tap('Search map'); };
  await search('11.02, 76.96');
  await search('11.06123456, 76.99123456');
  await page.locator('.entrance-address').filter({ hasText: 'Market Road' }).waitFor();
  await page.waitForTimeout(900);
  await tap('Confirm Delivery Location');
  const fields = await page.locator('.address-fields input').evaluateAll(nodes => Object.fromEntries(nodes.map(n => [n.name,n.value])));
  assert.equal(fields.street, 'Market Road');
  assert.equal(fields.village, 'Ganapathy');
  assert.equal(fields.postalCode, '641006');
  assert.equal(fields.state, 'Tamil Nadu');
  assert.equal(fields.houseNumber, '');
  await page.getByPlaceholder('Aarav Sharma').fill('Test customer');
  await page.getByPlaceholder('+91 98765 43210').fill('9999999999');
  await page.locator('input[name=houseNumber]').fill('32A');
  await page.locator('#checkout-form select').last().selectOption('COD');
  const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/orders')), tap(/Place Order/)]);
  const { order } = await response.json();
  assert.deepEqual(order.deliveryLocation.coordinates, [76.99123456,11.06123456]);
  assert.equal(order.customerInfo.address, '32A, Market Road, Ganapathy, Coimbatore, Tamil Nadu - 641006');
  const { address } = await api(customer, 'POST', '/customer/addresses', { deliveryLocation: response.request().postDataJSON().deliveryLocation,
    phone: '9999999999', label: 'Home' }, 201);
  assert.deepEqual(address.deliveryLocation.coordinates, order.deliveryLocation.coordinates);
  assert.equal(address.deliveryLocation.village, 'Ganapathy');
});

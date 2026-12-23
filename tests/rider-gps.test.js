const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { setup, origin } = require('./fixture');

test('Rider GPS recovery, quality checks and one-click Go online', { timeout: 120000 }, async t => {
  const { base, register } = await setup(t);
  const { createServer } = await import('vite');
  const server = await createServer({ server: {
    host: '127.0.0.1', port: 5198, open: false, hmr: false, watch: null,
    proxy: { '/api': { target: base, changeOrigin: true }, '/socket.io': { target: base, ws: true } },
  }, logLevel: 'error' });
  await server.listen();
  t.after(() => server.close());
  const site = 'http://127.0.0.1:' + server.httpServer.address().port;
  const token = await register('gps-resume');
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 },
    permissions: ['geolocation'], geolocation: { latitude: origin.lat, longitude: origin.lng, accuracy: 9 } });
  page.setDefaultTimeout(9000);
  const statusRequests = [];
  page.on('request', req => {
    if (req.method() === 'PATCH' && req.url().endsWith('/delivery/me/status')) statusRequests.push(req.postDataJSON());
  });
  await page.route('**/*', r => r.request().url().startsWith(site + '/') ? r.continue() : r.abort());
  await page.context().addCookies([{ name: 'cn_session', value: token, url: site, httpOnly: true, sameSite: 'Lax' }]);
  await page.addInitScript(({ site, origin }) => {
    if (location.origin !== site) return;
    window.gpsScenario = 'unavailable';
    window.requests = [];
    // Keep the browser's real watchPosition, control one-shot readings for deterministic failures.
    navigator.geolocation.getCurrentPosition = (ok, fail, options) => {
      const mode = window.gpsScenario;
      window.requests.push(options.enableHighAccuracy);
      if (mode === 'denied') return fail({ code: 1 });
      if (mode === 'timeout') return fail({ code: 3 });
      if (mode === 'unavailable' || (mode === 'alternate' && options.enableHighAccuracy)) return fail({ code: 2 });
      const complete = () => ok({ coords: { latitude: origin.lat, longitude: origin.lng,
        accuracy: mode === 'weak' ? 1800 : 12 }, timestamp: Date.now() - (mode === 'stale' ? 70000 : 0) });
      if (mode === 'delayed') window.releasePosition = complete;
      else complete();
    };
  }, { site, origin });
  const setMode = mode => page.evaluate(value => { window.requests = []; window.gpsScenario = value; }, mode);
  const go = page.getByRole('switch');
  const status = page.locator('.gps-status');
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await status.getByText(/GPS unavailable/).waitFor();
  assert.equal(await go.getAttribute('aria-checked'), 'false');
  if (process.env.CHEFNAVI_SCREENSHOTS) {
    require('node:fs').mkdirSync(process.env.CHEFNAVI_SCREENSHOTS, { recursive: true });
    await page.screenshot({ path: require('node:path').join(process.env.CHEFNAVI_SCREENSHOTS, 'gps-help.png') });
  }
  for (const [mode, message] of [['weak', /1800 m/], ['stale', /out of date/], ['timeout', /timed out/], ['denied', /GPS blocked/]]) {
    await setMode(mode);
    await go.click();
    await status.getByText(message).waitFor();
    await go.filter({ hasText: 'Go online' }).waitFor();
    assert.equal(await go.getAttribute('aria-checked'), 'false');
  }
  assert.deepEqual(await page.evaluate(() => window.requests), [true]);
  await setMode('delayed');
  await go.click();
  await go.filter({ hasText: 'Cancel' }).click();
  await page.evaluate(() => window.releasePosition());
  await status.getByText(/GPS ±12/).waitFor();
  assert.equal(statusRequests.length, 0);
  await setMode('unavailable');
  await status.getByRole('button').click();
  await status.getByText(/GPS unavailable/).waitFor();
  await setMode('alternate');
  await go.click();
  await page.getByText(/Listening for orders ready/).waitFor();
  assert.deepEqual(await page.evaluate(() => window.requests), [true, false]);
  assert.equal(statusRequests.length, 1);
  assert.equal(statusRequests[0].accuracy, 12);
  assert.equal(statusRequests[0].online, true);
  assert.equal(await go.getAttribute('aria-checked'), 'true');
  assert.equal(await page.getByText(/Tap Go online after GPS updates/).count(), 0);
  await go.click();
  await go.filter({ hasText: 'Go online' }).waitFor();
  assert.equal(statusRequests.at(-1).online, false);
  await page.close();
});

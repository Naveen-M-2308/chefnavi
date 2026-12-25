const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { setup } = require('./fixture');

test('Guest cart, routing guards, mobile nav, customer security, and CSV export', { timeout: 100000 }, async (t) => {
  const { base, admin, customer, api, prepareKitchen } = await setup(t);
  await prepareKitchen(0.8);

  let vite;
  let browser;
  let page;

  try {
    // 1. Health & readiness endpoints
    const liveRes = await fetch(base + '/api/health');
    assert.equal(liveRes.status, 200);
    const liveJson = await liveRes.json();
    assert.equal(liveJson.status, 'ok');
    assert.equal(liveJson.db, 'connected');

    const readyRes = await fetch(base + '/api/health/ready');
    assert.equal(readyRes.status, 200);
    assert.equal((await readyRes.json()).status, 'ready');

    // 2. Customer profile avatar & review ownership checks
    await api(customer, 'PUT', '/customer/profile', { avatar: 'javascript:alert(1)' }, 400);
    await api(customer, 'POST', '/customer/reviews', { rating: 5, comment: 'Fake review' }, 403);

    // 3. Admin CSV export (replaces vulnerable xlsx)
    const exportRes = await fetch(base + '/api/admin/orders/export/excel', {
      headers: { Cookie: 'cn_session=' + admin },
    });
    assert.equal(exportRes.status, 200);
    assert.match(exportRes.headers.get('content-type') || '', /text\/csv/);
    const csvBody = await exportRes.text();
    assert.ok(csvBody.includes('Order #'));

    // 4. Frontend routing, guest cart, and mobile nav via Vite + Playwright
    const { createServer } = await import('vite');
    vite = await createServer({
      server: {
        port: 5198,
        host: '127.0.0.1',
        hmr: false,
        watch: null,
        proxy: { '/api': { target: base, changeOrigin: true }, '/socket.io': { target: base, ws: true } },
      },
      logLevel: 'error',
    });
    await vite.listen();
    const site = 'http://127.0.0.1:' + vite.httpServer.address().port;
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });

    page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(15000);

    // Guest cart visible & opens CartDrawer
    await page.goto(site, { waitUntil: 'domcontentloaded' });
    await page.locator('.dish-card .btn-primary').first().click();
    const cartBtn = page.getByRole('button', { name: 'Cart', exact: true });
    await cartBtn.waitFor();
    assert.equal(await cartBtn.locator('.cart-badge').innerText(), '1');
    await cartBtn.click();
    await page.getByRole('button', { name: /Proceed to Checkout/ }).waitFor();
    await page.getByRole('button', { name: 'Close cart' }).click();

    // Mobile hamburger menu & search
    await page.getByRole('button', { name: 'Toggle Menu' }).click();
    await page.locator('.mobile-drawer input[placeholder="Search dishes..."]').waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false);

    // Direct URL routing & role guards
    await page.goto(site + '/admin', { waitUntil: 'domcontentloaded' });
    await page.getByText('CHEFNAVI Admin').waitFor();
    assert.equal(await page.getByText('Orders & Status').count(), 0);

    await page.goto(site + '/delivery', { waitUntil: 'domcontentloaded' });
    await page.getByText(/Delivery Partner|Partner Portal/i).first().waitFor();

    await page.goto(site + '/nonexistent-page', { waitUntil: 'domcontentloaded' });
    await page.getByText('Page Not Found').waitFor();
  } catch (err) {
    const bodyText = page ? await page.evaluate(() => document.body?.innerText || '').catch(() => '') : '';
    console.error('[remediation.test.js diagnostic]', err.stack || err.message, '\n[page url]:', page?.url(), '\n[body]:', bodyText.slice(0, 300));
    throw err;
  } finally {
    await page?.close().catch(() => {});
    if (browser?.isConnected()) await browser.close().catch(() => {});
    if (vite?.httpServer?.listening) await vite.close().catch(() => {});
  }
});

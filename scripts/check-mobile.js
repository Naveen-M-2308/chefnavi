// Disposable local check. Never connects to a session serving a rider's phone.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright-core');
const home = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'ChefNavi', 'Mobile');
async function run() {
  const server = fork(path.join(__dirname, 'mobile-test.js'), [], {
    env: { ...process.env, MOBILE_TEST_PORT: '5196' }, silent: true, windowsHide: true,
  });
  let browser, rider, desk;
  const issues = [];
  try {
    server.stderr.on('data', data => console.error(data.toString().slice(0,450)));
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Startup timed out')), 115000);
      server.on('exit', () => { clearTimeout(timer); reject(Error('Test service stopped')); });
      server.stdout.on('data', data => {
        if (data.toString().includes('Test server ready')) { clearTimeout(timer); resolve(); }
      });
    });
    const info = JSON.parse(fs.readFileSync(path.join(home, 'session-5196.json'), 'utf8'));
    const url = 'http://127.0.0.1:5196';
    assert.equal(info.pid, server.pid);
    assert.equal((await fetch(url + '/api/delivery/me/dashboard')).status, 404);
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
    rider = await browser.newPage({ viewport: { width:390, height:844 }, permissions:['geolocation'],
      geolocation:{latitude:11.02,longitude:76.96,accuracy:6} });
    desk = await browser.newPage({ viewport: { width:1200,height:800 } });
    for (const page of [desk, rider]) {
      page.setDefaultTimeout(27000);
      page.on('pageerror', e => issues.push(e.message));
      page.on('console', msg => {
        if (msg.type() === 'error' && msg.text().includes('Content Security Policy')) issues.push(msg.text().slice(0,150));
      });
    }
    await rider.goto(url + info.rider);
    await desk.goto(url + info.desk);
    assert.equal((await rider.request.get(url + '/field/state')).status(), 403);
    assert.equal((await desk.request.post(url + '/ride-login')).status(), 403);
    assert.equal((await rider.request.get(url + '/api/admin/dashboard')).status(), 403);
    const click = name => rider.getByRole('button',{name,exact:true}).first().click();
    await click('Sign in as test rider');
    await rider.getByText(/GPS ±6/).waitFor();
    await rider.getByRole('switch').click();
    await desk.getByText('Rider online').waitFor();
    console.log('Test rider, GPS, role restrictions OK');
    const map = desk.locator('.trip-map');
    await map.click({ position:{x:318,y:118} });
    await map.click({ position:{x:494,y:320} });
    await desk.getByRole('button',{ name:'Send test order' }).click();
    await rider.getByRole('button',{name:/Accept Order/}).click();
    await rider.locator('.cn-summary').waitFor();
    await click('Start');
    await click('Pickup');
    await click('Arrived at Restaurant');
    const code = desk.locator('output');
    await rider.getByPlaceholder('Pickup OTP').fill(await code.innerText());
    await click('Confirm Pickup');
    await desk.getByText('Order Picked Up', {exact:true}).waitFor();
    console.log('Order, offer, routing, pickup handoff OK');
    await rider.locator('.cn-summary').waitFor();
    await click('Start');
    await click('Delivery');
    await click('Arrived at Customer');
    await desk.getByText('Customer delivery OTP').waitFor();
    await rider.getByPlaceholder('Delivery OTP').fill(await code.innerText());
    await click('Verify Delivery OTP');
    await rider.getByRole('checkbox').check();
    await click('Complete Delivery');
    await desk.getByText(/Delivered #/).waitFor();
    await click('Earnings');
    await rider.getByText(/₹60 earned/).first().waitFor();
    console.log('Customer route, OTP, completion and simulated earnings OK');
    assert.deepEqual(issues, []);
  } catch (err) {
    console.error(issues.slice(0, 4));
    for (const page of [rider, desk]) if (page) console.log((await page.locator('body').innerText()).replace(/\d{4,}/g,'…').slice(-430));
    throw err;
  } finally {
    if (browser) await browser.close();
    if (server.connected) {
      const exited = once(server, 'exit');
      server.send('stop');
      await exited;
    }
  }
}
run().catch(err => { console.error(err.message.slice(0,440)); process.exitCode = 1; });

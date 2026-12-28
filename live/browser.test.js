const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { createLive } = require('./server');
const path = require('node:path');
const fs = require('node:fs');

test('SQLite practice trip from checkout to replay across four views', { timeout:120000 }, async t => {
  const app=createLive({filename:':memory:',routerURL:'',geocoder:'http://127.0.0.1:1'});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const site='http://127.0.0.1:'+app.server.address().port;
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true});
  t.after(async()=>{await browser.close();await app.close();});
  const errors=[];
  const shot=async (p,file)=>{
    fs.mkdirSync('build/live-check',{recursive:true});
    await p.locator('.leaflet-tile-loaded').first().waitFor({timeout:4000}).catch(()=>{});
    await p.waitForTimeout(700);
    await p.screenshot({path:path.join('build/live-check',file+'.png')});
  };
  async function tab(url,mobile=false){
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1330,height:900}});
    p.setDefaultTimeout(22000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(site+url,{waitUntil:'domcontentloaded'});
    return p;
  }
  const press=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
  const shop=await tab('/');
  await press(shop,'Add');
  await shop.locator('.trip-map-host').click({position:{x:120,y:130}});
  await press(shop,'Use this pin as practice pickup');
  await shop.locator('.trip-map-host').click({position:{x:275,y:80}});
  await shop.getByLabel('Final address').fill('Door 12, Market Road');
  await shot(shop,'store');
  await shop.getByRole('button',{name:/Place test order/}).click();
  await shop.waitForURL('**/track?order=*');
  const kitchen=await tab('/restaurant');
  await press(kitchen,'Accept order');
  await press(kitchen,'Start preparing');
  const pin=await kitchen.locator('.code b').innerText();
  const rider=await tab('/driver',true);
  await press(rider,'Accept order');
  await rider.getByLabel('Simulation speed').selectOption('16');
  await press(rider,'Simulate this leg');
  await rider.getByLabel('Restaurant pickup PIN').waitFor();
  await shot(rider,'driver');
  await shot(kitchen,'kitchen');
  const ops=await tab('/ops');
  await ops.getByText(/1 live rider/).waitFor();
  await shot(ops,'ops');
  await rider.getByLabel('Restaurant pickup PIN').fill('0000');
  await press(rider,'Verify pickup');
  await rider.getByText(/Incorrect handoff/).waitFor();
  await rider.getByLabel('Restaurant pickup PIN').fill(pin);
  await press(rider,'Verify pickup');
  await press(rider,'Simulate this leg');
  await rider.getByLabel('Customer delivery OTP').waitFor();
  const completedLeg = app.db.list('ops')[0];
  assert.ok(completedLeg.pickup);
  const saved=app.db.view(app.db.order(completedLeg.id),'customer',true);
  assert.equal(saved.trail.filter(f=>f.phase==='pickup').at(-1).lat,completedLeg.pickup.lat);
  assert.equal(completedLeg.fix.lat,completedLeg.lat);
  assert.equal(completedLeg.fix.lng,completedLeg.lng);
  const otp=await shop.locator('.code b').innerText();
  await shot(shop,'tracking');
  await rider.getByLabel('Customer delivery OTP').fill(otp);
  await press(rider,'Complete delivery');
  await press(shop,'Replay');
  await shop.getByRole('slider').waitFor();
  await shop.waitForFunction(()=>Number(document.querySelector('input[type=range]').value)>0);
  await shot(shop,'replay');
  assert.equal(await shop.locator('.trip-log li').count(),9);
  assert.equal(app.db.summary().counts.order_events,9);
  assert.ok(app.db.summary().counts.location_breadcrumbs>1);
  assert.deepEqual(errors,[]);
});

test('Mobile rider shares browser location on both legs and stops after the final OTP', {timeout:65000}, async t=>{
  const app=createLive({filename:':memory:',routerURL:''});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(()=>app.close());
  const site='http://127.0.0.1:'+app.server.address().port;
  const kitchen={...app.db.shops[0],lat:10.99,lng:77.29};
  const id=app.db.create({shop:kitchen.id,items:[{id:kitchen.menu[0].id,quantity:1}],
    pickup:{lat:kitchen.lat,lng:kitchen.lng},
    address:'GPS test entrance',lat:kitchen.lat+0.0002,lng:kitchen.lng,requestId:'test-browser-gps-order'});
  app.db.action(id,'accepted',{});
  app.db.action(id,'preparing',{});
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},permissions:['geolocation'],
    geolocation:{latitude:kitchen.lat,longitude:kitchen.lng,accuracy:6}});
  page.setDefaultTimeout(17000);
  await page.goto(site+'/driver?order='+id,{waitUntil:'domcontentloaded'});
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await click('Accept order');
  await click('Start real GPS');
  await page.getByLabel('Restaurant pickup PIN').fill(app.db.order(id).pickup_pin);
  assert.equal(app.db.last(id).source,'gps');
  assert.equal(app.db.last(id).phase,'pickup');
  await click('Verify pickup');
  await page.getByRole('heading',{name:/On the way to you|Arriving nearby/}).waitFor();
  // Emulate travelling to the actual entrance. Chrome reuses a stationary mock fix's timestamp.
  await page.waitForTimeout(3200);
  await page.context().setGeolocation({latitude:kitchen.lat+0.0002,longitude:kitchen.lng,accuracy:6});
  await page.getByLabel('Customer delivery OTP').waitFor();
  assert.equal(app.db.last(id).phase,'delivery');
  await page.waitForFunction(()=>document.querySelector('.ride small:nth-of-type(2)')?.textContent.includes('At pin'));
  assert.equal(app.db.last(id).lat,app.db.order(id).lat);
  await page.getByLabel('Customer delivery OTP').fill(app.db.order(id).delivery_otp);
  await click('Complete delivery');
  await page.getByRole('slider').waitFor();
  assert.equal(app.db.order(id).status,'delivered');
  assert.equal(await page.getByText('Stop GPS').count(),0);
});

test('HTTPS proxy pairing grants only the practice rider view', async t=>{
  const key=require('node:crypto').randomBytes(32).toString('hex');
  const app=createLive({filename:':memory:',riderKey:key,routerURL:''});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.server.address().port;
  const headers={ 'X-Forwarded-Proto':'https', 'X-Forwarded-Host':'practice.example.test' };
  const get=path=>fetch(base+path,{headers,redirect:'manual'});
  assert.equal((await get('/driver')).status,403);
  assert.equal((await get('/pair?key=wrong')).status,403);
  const pair=await get('/pair?key='+key);
  assert.equal(pair.status,302);
  assert.equal(pair.headers.get('location'),'/driver');
  const cookie=pair.headers.get('set-cookie');
  assert.ok(cookie.includes('HttpOnly') && cookie.includes('Secure') && !cookie.includes(key));
  headers.Cookie=cookie.split(';')[0];
  assert.equal((await get('/driver')).status,200);
  assert.equal((await get('/api/orders?role=driver')).status,200);
  for(const route of ['/','/ops','/api/ops/summary','/restaurant','/api/orders?role=restaurant','/api/orders?role=customer']){
    assert.equal((await get(route)).status,403);
  }
});

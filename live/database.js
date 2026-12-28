const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const { validateFix, distance } = require('../services/telemetry');

const catalog = [
  ['cbe','Coimbatore','Kovai Social',11.0168,76.9558,4.8,18,[
    ['Saffron risotto',290,'1476124369491-e7addf5db371','Parmesan, saffron and slow-cooked arborio rice'],
    ['Harissa chicken bowl',340,'1546069901-ba9599a7e63c','Roast chicken, crunchy greens and lemon'],
    ['Avocado salad',235,'1512621776951-a57141f2eefd','Quinoa, garden vegetables and mint'],
    ['Chocolate lava cake',165,'1624353365286-3f8d62daad51','Warm chocolate centre with a cocoa crust']]],
  ['maa','Chennai','Marina Slice',13.0604,80.2496,4.7,21,[
    ['Burrata margherita',355,'1574071318508-1cdbab80d002','Basil, slow-roasted tomatoes and burrata'],
    ['Pepperoni pizza',440,'1628840042765-356cda07504e','Hot honey and smoked mozzarella'],
    ['Tiramisu',170,'1571877227200-a0d98ea607e9','Espresso, mascarpone and cocoa']]],
  ['blr','Bengaluru','The Garden Table',12.9716,77.5946,4.9,16,[
    ['Brioche burger',310,'1568901346375-23c9450c58cd','Cheddar, house pickles and caramelised onions'],
    ['Mushroom burger',290,'1550547660-d9450f859349','Grilled mushrooms and halloumi'],
    ['Chilli noodles',265,'1585032226651-759b368d7246','Garlic oil, sesame and spring onions']]],
];
const stages = ['placed','accepted','preparing','heading_to_restaurant','arrived_at_restaurant','picked_up','on_the_way','arriving','delivered'];
function expect(value, message, status = 400) {
  if (!value) throw Object.assign(new Error(message), { status });
}
const pin = () => String(crypto.randomInt(1000, 10000));
function connect(filename) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;");
  db.exec(
    "CREATE TABLE IF NOT EXISTS restaurants (id TEXT PRIMARY KEY,city TEXT,name TEXT,lat REAL,lng REAL,rating REAL,prep INTEGER,menu TEXT);" +
    "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY,request_id TEXT UNIQUE,shop TEXT REFERENCES restaurants(id),items TEXT,total INTEGER,address TEXT,lat REAL,lng REAL,status TEXT,pickup_pin TEXT,delivery_otp TEXT,failures INTEGER DEFAULT 0,locked_until INTEGER DEFAULT 0,rider TEXT,created INTEGER,updated INTEGER);" +
    "CREATE TABLE IF NOT EXISTS order_events (id INTEGER PRIMARY KEY,order_id TEXT REFERENCES orders(id),stage TEXT,at INTEGER,UNIQUE(order_id,stage));" +
    "CREATE TABLE IF NOT EXISTS location_breadcrumbs (id INTEGER PRIMARY KEY,order_id TEXT REFERENCES orders(id),lat REAL,lng REAL,heading REAL,speedKmh REAL,accuracy REAL,phase TEXT,source TEXT,timestamp INTEGER,at INTEGER);" +
    "CREATE INDEX IF NOT EXISTS route_log ON location_breadcrumbs(order_id,id);" +
    "CREATE INDEX IF NOT EXISTS active_orders ON orders(status,created);"
  );
  const stmt = sql => db.prepare(sql);
  if (!stmt("PRAGMA table_info(orders)").all().some(col => col.name === 'pickup')) {
    db.exec('ALTER TABLE orders ADD COLUMN pickup TEXT');
  }
  for (const [id,city,name,lat,lng,rating,prep,menu] of catalog) {
    stmt('INSERT OR IGNORE INTO restaurants VALUES(?,?,?,?,?,?,?,?)').run(id,city,name,lat,lng,rating,prep,JSON.stringify(
      menu.map(([title,price,photo,description],n) => ({ id: id + n, title, price, photo, description }))));
  }
  const shops = stmt('SELECT * FROM restaurants').all().map(r => ({ ...r, menu: JSON.parse(r.menu) }));
  const shopFor = id => shops.find(r => r.id === id);
  const pickupFor = row => row.pickup ? JSON.parse(row.pickup) : shopFor(row.shop);
  const order = id => {
    const row = stmt('SELECT * FROM orders WHERE id=?').get(id);
    expect(row, 'Choose an existing order.', 404);
    return row;
  };
  const last = id => stmt('SELECT * FROM location_breadcrumbs WHERE order_id=? ORDER BY id DESC LIMIT 1').get(id);
  function atomic(work) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function advance(id, stage) {
    const now = Date.now();
    stmt('INSERT INTO order_events(order_id,stage,at) VALUES(?,?,?)').run(id, stage, now);
    stmt('UPDATE orders SET status=?,updated=?,failures=0,locked_until=0 WHERE id=?').run(stage, now, id);
  }
  function create({ shop, address, items, lat, lng, requestId, pickup }) {
    const r = shopFor(shop);
    expect(r && Array.isArray(items) && items.length > 0 && items.length <= r.menu.length, 'Select a meal.');
    expect(typeof requestId === 'string' && /^[\w-]{16,80}$/.test(requestId), 'Missing checkout reference.');
    expect(typeof address === 'string' && address.trim().length >= 4 && address.length <= 240, 'Enter the final delivery address.');
    const valid = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Math.abs(p.lat) <= 90 &&
      Math.abs(p.lng) <= 180 && (p.lat !== 0 || p.lng !== 0);
    expect(!pickup || valid(pickup), 'Choose a valid pickup pin.');
    const custom = pickup ? JSON.stringify({ lat:pickup.lat, lng:pickup.lng }) : null;
    expect(valid({ lat,lng }) && distance(pickup || r, { lat, lng }) <= 30000,
      'Choose a drop pin within 30 km of pickup. You can set your own practice pickup first.');
    const lines = items.map(i => {
      const dish = r.menu.find(d => d.id === i?.id);
      expect(dish && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 20, 'Invalid dish or quantity.');
      return { title: dish.title, quantity: i.quantity, price: dish.price };
    });
    const previous = stmt('SELECT * FROM orders WHERE request_id=?').get(requestId);
    if (previous) {
      expect(previous.shop === shop && previous.items === JSON.stringify(lines) && previous.address === address.trim() &&
        previous.lat === lat && previous.lng === lng && previous.pickup === custom, 'Checkout has already been used.', 409);
      return previous.id;
    }
    const total = lines.reduce((sum,l) => sum + l.price * l.quantity, 0);
    const id = 'CN-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    return atomic(() => {
      stmt('INSERT INTO orders(id,request_id,shop,items,total,address,lat,lng,pickup_pin,created,pickup) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
        .run(id,requestId,shop,JSON.stringify(lines),total,address.trim(),lat,lng,pin(),Date.now(),custom);
      advance(id,'placed');
      return id;
    });
  }
  function action(id, next, body) {
    const o = order(id);
    expect(stages[stages.indexOf(o.status) + 1] === next &&
      ['accepted','preparing','heading_to_restaurant','picked_up','delivered'].includes(next), 'Refresh and complete the current step.', 409);
    if (next === 'picked_up' || next === 'delivered') {
      expect(Date.now() >= o.locked_until, 'Too many attempts. Wait one minute.', 429);
      const expected = next === 'picked_up' ? o.pickup_pin : o.delivery_otp;
      if (typeof body.code !== 'string' || !/^\d{4}$/.test(body.code) || !expected ||
        !crypto.timingSafeEqual(Buffer.from(body.code), Buffer.from(expected))) {
        stmt('UPDATE orders SET failures=?,locked_until=? WHERE id=?').run((o.failures+1)%5, o.failures >= 4 ? Date.now()+60000 : 0,id);
        expect(false, 'Incorrect handoff code. Confirm the four digits.', 400);
      }
    }
    return atomic(() => {
      if (next === 'heading_to_restaurant') {
        const name = String(body.rider || '').trim();
        expect(name && name.length <= 40, 'Enter the rider name.');
        stmt('UPDATE orders SET rider=? WHERE id=?').run(name,id);
      }
      advance(id,next);
      if (next === 'picked_up') {
        stmt('UPDATE orders SET pickup_pin=NULL,delivery_otp=? WHERE id=?').run(pin(), id);
        advance(id,'on_the_way');
      }
      if (next === 'delivered') stmt('UPDATE orders SET delivery_otp=NULL WHERE id=?').run(id);
    });
  }
  function location(id, input, simulation = false) {
    const o = order(id);
    const pickup = ['heading_to_restaurant', 'arrived_at_restaurant'].includes(o.status);
    expect(pickup || ['on_the_way','arriving'].includes(o.status), 'This leg is already complete or has not started.', 409);
    const target = pickup ? pickupFor(o) : o;
    const source = simulation ? 'simulator' : 'gps';
    const prev = last(id);
    expect(!prev || prev.source === source, 'Finish this trip using the same location mode.', 409);
    const fix = validateFix(input, prev, simulation ? input.timestamp : Date.now());
    if (prev?.timestamp === fix.timestamp) return;
    const arrived = !['arrived_at_restaurant','arriving'].includes(o.status) && distance(fix,target) <= (pickup ? 95 : 180);
    atomic(() => {
      stmt('INSERT INTO location_breadcrumbs(order_id,lat,lng,heading,speedKmh,accuracy,phase,source,timestamp,at) VALUES(?,?,?,?,?,?,?,?,?,?)')
        .run(id, fix.lat, fix.lng, fix.heading, fix.speedKmh, fix.accuracy, pickup ? 'pickup' : 'delivery', source, fix.timestamp, Date.now());
      if (arrived) advance(id, pickup ? 'arrived_at_restaurant' : 'arriving');
    });
    return arrived;
  }
  function view(row, role, full = false) {
    const { id, shop, items, total, lat, lng, address, status, created, rider } = row;
    const restaurant = pickupFor(row);
    const pickup = stages.indexOf(status) <= 4;
    const result = { id, shop, items: JSON.parse(items), total, status, created, rider };
    if (row.pickup) result.pickup = restaurant;
    if (role !== 'restaurant') Object.assign(result, { lat, lng, address });
    if (role === 'restaurant' && pickup) result.pickupPin = row.pickup_pin;
    if (role === 'customer' && ['on_the_way','arriving'].includes(status)) result.otp = row.delivery_otp;
    if (role !== 'restaurant' || pickup) result.fix = last(id);
    if (full) {
      result.events = stmt('SELECT stage,at FROM order_events WHERE order_id=? ORDER BY id').all(id);
      result.trail = stmt('SELECT lat,lng,heading,accuracy,speedKmh,source,phase,at FROM location_breadcrumbs WHERE order_id=? ORDER BY id').all(id);
    }
    if (result.fix && status !== 'delivered') {
      result.meters = distance(result.fix, pickup ? restaurant : row);
      result.phase = pickup ? 'pickup' : 'delivery';
    }
    return result;
  }
  function summary() {
    const counts = {};
    for (const table of ['restaurants','orders','order_events','location_breadcrumbs']) counts[table] = stmt('SELECT count(*) AS n FROM ' + table).get().n;
    const pings = stmt('SELECT order_id AS label,lat,lng,heading,speedKmh,accuracy,source,phase,at FROM location_breadcrumbs ORDER BY id DESC LIMIT 15').all();
    return { counts, pings };
  }
  return { shops, shopFor, pickupFor, order, create, action, location, last, view, summary, close: () => db.close(),
    list: role => stmt('SELECT * FROM orders ORDER BY created DESC').all().map(row => view(row,role)) };
}
module.exports = { connect, stages, expect };

const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

const proof = { id: 'pay_Test123', order_id: 'order_Test123', currency: 'INR', status: 'captured', amount: 16600 };
let clientRequests = 0;
class TestGateway {
  orders = { create: async data => { clientRequests++; return { ...data, id: proof.order_id }; } };
  payments = { fetch: async () => ({ ...proof }) };
}
// This suite never contacts a payment or email provider.
require.cache[require.resolve('razorpay')] = { exports: TestGateway, loaded: true };
Object.assign(process.env, { RAZORPAY_KEY_ID: 'rzp_test_example', RAZORPAY_KEY_SECRET: crypto.randomUUID(),
  RAZORPAY_WEBHOOK_SECRET: crypto.randomUUID(), SMTP_USER: 'test@example.test', SMTP_PASS: 'test', ADMIN_MFA_REQUIRED: 'true' });
const { setup } = require('./fixture');
const Order = require('../models/Order');
const User = require('../models/User');
const sign = (s, value) => crypto.createHmac('sha256', s).update(value).digest('hex');

test('Checkout, permissions, sessions and signed gateway notifications', async t => {
  const { api, admin, customer, prepareKitchen, base, account } = await setup(t);
  const { restaurantToken, payload } = await prepareKitchen(0.3);
  const branch = await prepareKitchen(0.4);
  const path = '/restaurants/me/dishes/' + payload.items[0].dishId;
  await t.test('kitchens can edit only their menu and cannot move a dish', async () => {
    await api(branch.restaurantToken, 'PUT', path, { price: 1 }, 404);
    await api(branch.restaurantToken, 'DELETE', path, {}, 404);
    const { dish } = await api(restaurantToken, 'PUT', path, { name: 'Lunch', restaurant: branch.restaurant.id });
    assert.notEqual(dish.restaurant, branch.restaurant.id);
    assert.equal(dish.price, 120);
    await api(restaurantToken, 'PUT', path, { inStock: false });
    await api(customer, 'POST', '/orders', payload, 400);
    await api(restaurantToken, 'PUT', path, { inStock: true });
  });
  await t.test('parallel COD retries, edited payload, payment override, guest cookie and tracking', async () => {
    const body = { ...payload, clientOrderId: crypto.randomUUID() };
    const [one,two] = await Promise.all([1,2].map(() => api(customer, 'POST', '/orders', body, 201)));
    assert.equal(one.order._id, two.order._id);
    assert.equal(one.order.checkoutKey, undefined);
    await api(customer, 'POST', '/orders', { ...body, customerInfo: { ...body.customerInfo, name: 'Edit' } }, 409);
    await api(admin, 'PATCH', '/admin/orders/' + one.order._id, { paymentStatus: 'Paid' }, 403);
    const response = await fetch(base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ChefNavi': '1' },
      body: JSON.stringify(body) });
    const guest = await response.json();
    assert.equal(guest.guestToken, undefined);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    await api(null,'GET','/orders/track/' + guest.order.orderNumber, null, 200, { Cookie: cookie.split(';')[0] });
  });
  await t.test('browser session, CSRF, login challenge, logout and revocation', async () => {
    const password = crypto.randomUUID();
    const email = 'admin@example.test';
    await User.updateOne({ email }, { passwordHash: await bcrypt.hash(password, 5) });
    let code;
    t.mock.method(require('nodemailer'), 'createTransport', () => ({ sendMail: async details => {
      code = details.text.match(/\b\d{6}\b/)[0];
    } }));
    const headers = { 'X-ChefNavi': '1', 'Content-Type': 'application/json' };
    const first = await api(null, 'POST', '/auth/login', { email, password }, 202, headers);
    assert.ok(first.adminCodeRequired && !first.token);
    const login = { email, password, adminCode: code };
    await api(null, 'POST', '/auth/login', { ...login, adminCode: '000000' }, 401, headers);
    const response = await fetch(base + '/api/auth/login', { method:'POST', headers, body: JSON.stringify(login) });
    assert.equal((await response.json()).token, undefined);
    const set = response.headers.get('set-cookie');
    assert.match(set, /HttpOnly/);
    assert.match(set, /SameSite=Lax/);
    const Cookie = set.split(';')[0];
    await api(null, 'POST', '/auth/login', login, 401, headers);
    await api(null, 'GET', '/admin/dashboard', null, 200, { Cookie });
    await api(null, 'POST', '/auth/logout-all', {}, 403, { Cookie });
    await api(null, 'POST', '/auth/logout-all', {}, 403, { ...headers, Cookie, Origin: 'https://untrusted.invalid' });
    await api(null, 'POST', '/auth/logout-all', {}, 200, { ...headers, Cookie });
    await api(null, 'GET', '/admin/dashboard', null, 401, { Cookie });
  });
  await t.test('backups restore data and indexes only to a new recovery database', async () => {
    const { backup, restoreTest } = require('../scripts/backup');
    const mongo = require('mongoose').connection;
    const fs = require('node:fs/promises');
    const path = require('node:path');
    const key = crypto.randomBytes(32);
    const dir = await fs.mkdtemp(path.join(require('node:os').tmpdir(), 'cn-backup-'));
    const file = path.join(dir, 'test.cnbackup');
    try {
      const dest = mongo.getClient().db('chefnavi_restore_sandbox');
      const count = await backup(mongo.db, file, key);
      await assert.rejects(restoreTest(dest, file, crypto.randomBytes(32)));
      assert.equal(await restoreTest(dest, file, key), count);
      assert.equal(await dest.collection('orders').countDocuments(), await Order.countDocuments());
      assert.equal(await dest.collection('sessions').countDocuments(), 0);
      assert.ok((await dest.collection('orders').indexes()).some(i => i.key.checkoutKey === 1 && i.unique));
      await assert.rejects(restoreTest(dest, file, key));
    } finally {
      await fs.unlink(file).catch(() => {});
      await fs.rmdir(dir);
    }
  });
  const body = { ...payload, clientOrderId: crypto.randomUUID(), expectedTotal: 166, paymentMethod: 'UPI' };
  const post = { ...body, razorpayOrder: proof.order_id, paymentId: proof.id,
    signature: sign(process.env.RAZORPAY_KEY_SECRET, proof.order_id + '|' + proof.id) };
  async function event(type, entity, expected = 200, invalid = false) {
    const json = { event: type, payload: { [type.split('.')[0]]: { entity } } };
    return api(null, 'POST', '/razorpay/webhook', json, expected,
      { 'x-razorpay-signature': sign(process.env.RAZORPAY_WEBHOOK_SECRET, JSON.stringify(json) + (invalid ? ' ' : '')) });
  }
  await t.test('paid order requires authenticated capture and stays bound to original user, price and pin', async () => {
    await api(customer, 'POST', '/create-order', { ...body, expectedTotal: 1 }, 409);
    for (let i = 0; i < 2; i++) {
      const created = await api(customer, 'POST', '/create-order', body);
      assert.equal(created.amount, 16600);
    }
    assert.equal(clientRequests, 1);
    const profile = '/restaurants/me/profile';
    const { restaurant } = await api(restaurantToken, 'GET', '/restaurants/me/dashboard');
    await api(restaurantToken, 'PUT', profile, { pickupLocation: null });
    const unavailable = await api(customer, 'POST', '/create-order', body, 409);
    assert.equal(unavailable.code, 'PICKUP_UNAVAILABLE');
    await api(restaurantToken, 'PUT', profile, { pickupLocation: restaurant.pickupLocation });
    assert.equal((await api(customer, 'POST', '/create-order', body)).order_id, proof.order_id);
    assert.equal(clientRequests, 1);
    const other = await account('customer', { email: 'other@example.test' });
    await api(other, 'POST', '/orders', post, 402);
    await api(customer, 'POST', '/orders', { ...post, deliveryLocation: { ...post.deliveryLocation, coordinates: [77,11] } }, 402);
    await api(customer, 'POST', '/orders', { ...post, signature: 'invalid' }, 402);
    proof.amount = 1;
    await api(customer, 'POST', '/orders', post, 402);
    proof.amount = 16600;
    proof.status = 'authorized';
    await api(customer, 'POST', '/orders', post, 402);
    proof.status = 'captured';
    await event('payment.captured', proof, 402, true);
    assert.equal(await Order.countDocuments({ paymentId: proof.id }), 0);
    await Promise.all([event('payment.captured', proof), event('payment.captured', proof)]);
    const { order } = await api(customer, 'POST', '/orders', post, 201);
    assert.equal(order.paymentStatus, 'Paid');
    assert.equal(order.paymentId, undefined);
    assert.deepEqual(order.deliveryLocation.coordinates, body.deliveryLocation.coordinates);
    assert.equal(await Order.countDocuments({ paymentId: proof.id }), 1);
  });
  await t.test('refund stays pending until full confirmed amount, resists out-of-order events', async () => {
    const order = await Order.findOne({ paymentId: proof.id });
    const refund = { id: 'rfnd_Test1', payment_id: proof.id, currency: 'INR', amount: 16600, status: 'pending' };
    const original = global.fetch;
    const requests = [];
    t.mock.method(global,'fetch', async (url, opts) => {
      if (String(url).startsWith(base)) return original(url, opts);
      assert.ok(url.startsWith('https://api.razorpay.com/v1/'));
      requests.push(opts.headers['X-Refund-Idempotency']);
      if (requests.length === 1) throw new Error('Simulated provider timeout');
      return Response.json(refund);
    });
    const cancel = await api(customer, 'PATCH', '/customer/orders/' + order.id + '/cancel', {});
    assert.equal(cancel.order.paymentStatus, 'Refund Pending');
    await api(admin, 'POST', '/admin/orders/' + order.id + '/refund', {});
    assert.deepEqual(requests, ['cn-' + order.id, 'cn-' + order.id]);
    await event('refund.processed', { ...refund, status: 'processed', amount: 10 }, 409);
    assert.equal((await Order.findById(order.id)).paymentStatus, 'Refund Pending');
    await event('refund.processed', { ...refund, status: 'processed' });
    await event('refund.failed', { ...refund, status: 'failed' });
    assert.equal((await Order.findById(order.id)).paymentStatus, 'Refunded');
    await api(admin, 'POST', '/admin/orders/' + order.id + '/refund', {}, 409);
  });
  await t.test('admin and dish CRUD endpoints ignore mass-assigned protected fields', async () => {
    const createdDish = await api(admin, 'POST', '/dishes', {
      name: 'Whitelist Dish',
      slug: 'whitelist-dish-' + Date.now(),
      description: 'Test',
      category: 'Signature Bowls',
      price: 250,
      image: 'https://example.com/dish.jpg',
      rating: 1.2,
      reviewCount: 9999,
    }, 201);
    assert.notEqual(createdDish.dish.rating, 1.2);
    assert.notEqual(createdDish.dish.reviewCount, 9999);
    const createdRider = await api(admin, 'POST', '/admin/delivery-partners', {
      name: 'Whitelist Rider',
      phone: '+91 90000 00001',
      vehicleType: 'EV',
      vehicleNumber: 'TN-38-WL-0001',
      earnings: 999999,
      completedDeliveries: 5000,
    }, 201);
    assert.equal(createdRider.item.earnings || 0, 0);
    assert.equal(createdRider.item.completedDeliveries || 0, 0);
  });
  await t.test('admin MFA enforces OTP email delivery, rejects invalid/expired/reused OTP, and blocks failed sends', async () => {
    const nodemailer = require('nodemailer');
    const OTPVerification = require('../models/OTPVerification');
    const User = require('../models/User');
    const prevEnv = {
      ADMIN_MFA_REQUIRED: process.env.ADMIN_MFA_REQUIRED,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
    };
    const mfaEmail = 'mfa-admin-' + Date.now() + '@chefnavi.test';
    const mfaPass = 'MfaAdmin#Pass2026';
    const bcrypt = require('bcryptjs');
    const mfaUser = await User.create({
      name: 'MFA Admin',
      email: mfaEmail,
      passwordHash: await bcrypt.hash(mfaPass, 10),
      role: 'admin',
      isActive: true,
    });
    let sentCode = null;
    let shouldFail = true;
    let capturedOpts = null;
    const mockMailer = t.mock.method(nodemailer, 'createTransport', (opts) => {
      capturedOpts = opts;
      return {
        sendMail: async (mail) => {
          if (shouldFail) throw Object.assign(new Error('Invalid login'), { code: 'EAUTH', responseCode: 535 });
          const match = String(mail.text || '').match(/\b(\d{6})\b/);
          sentCode = match ? match[1] : null;
          return { accepted: [mail.to] };
        },
      };
    });
    try {
      process.env.ADMIN_MFA_REQUIRED = 'true';
      process.env.SMTP_HOST = ' smtp.gmail.com ';
      process.env.SMTP_PORT = '465';
      process.env.SMTP_USER = 'sender@chefnavi.test';
      process.env.SMTP_PASS = 'abcdefghijklmnop';

      // 1. Incorrect credentials rejected
      await api(null, 'POST', '/auth/login', { email: mfaEmail, password: 'WrongPassword!', portal: 'admin' }, 401);
      // 2. Failed email delivery returns 503 and does not grant admin session
      const failedRes = await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin' }, 503);
      assert.equal(failedRes.message, 'Could not send the administrator code.');
      assert.equal(await OTPVerification.countDocuments({ role: 'admin', email: mfaEmail }), 0);
      assert.equal(capturedOpts.host, 'smtp.gmail.com');
      assert.equal(capturedOpts.port, 465);
      assert.equal(capturedOpts.secure, true);
      assert.equal(capturedOpts.requireTLS, false);
      assert.ok(capturedOpts.connectionTimeout > 0);

      // 3. Successful email delivery returns 202 and requires OTP
      shouldFail = false;
      const initRes = await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin' }, 202);
      assert.equal(initRes.adminCodeRequired, true);
      assert.ok(/^\d{6}$/.test(sentCode || ''));

      // 4. Invalid OTP rejected
      await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin', adminCode: '000000' }, 401);

      // 5. Valid OTP grants admin session and allows /api/admin/dashboard
      const okRes = await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin', adminCode: sentCode }, 200);
      assert.ok(okRes.token);
      assert.equal(okRes.user.role, 'admin');
      await api(okRes.token, 'GET', '/admin/dashboard', undefined, 200);

      // 6. Reused OTP rejected
      await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin', adminCode: sentCode }, 401);

      // 7. Expired OTP rejected
      await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin' }, 202);
      await OTPVerification.updateOne({ role: 'admin', email: mfaEmail, verified: false }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
      await api(null, 'POST', '/auth/login', { email: mfaEmail, password: mfaPass, portal: 'admin', adminCode: sentCode }, 401);

      // 8. Unauthorized user rejected from admin API
      await api(null, 'GET', '/admin/dashboard', undefined, 401);
      await api(customer, 'GET', '/admin/dashboard', undefined, 403);
    } finally {
      mockMailer.mock.restore();
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await OTPVerification.deleteMany({ role: 'admin', email: mfaEmail });
      await User.deleteOne({ _id: mfaUser._id });
    }
  });
});

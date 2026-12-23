// Isolate even when a developer has configured live services in .env.
const randomSecret = () => require('crypto').randomBytes(32).toString('hex');
Object.assign(process.env, { NODE_ENV: 'test', JWT_SECRET: randomSecret(), DELIVERY_OTP_SECRET: randomSecret(),
  VONAGE_API_KEY: '', TWILIO_ACCOUNT_SID: '', VITE_FIREBASE_API_KEY: '' });
for (const name of ['SMTP_USER','SMTP_PASS','RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET']) {
  if (process.env.RAZORPAY_KEY_ID !== 'rzp_test_example') process.env[name] = '';
}
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createServer } = require('../server');
const { signToken } = require('../middleware/auth');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Dish = require('../models/Dish');
const Verification = require('../models/OTPVerification');

const origin = { lat: 11.02, lng: 76.96, accuracy: 9 };
const deliveryLocation = { type: 'Point', coordinates: [76.99, 11.06], houseNumber: '22', street: 'Market Road',
  area: 'Ganapathy', postalCode: '641006', city: 'Coimbatore', accuracy: 10, confirmed: true };
async function setup(t) {
  const db = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const server = createServer();
  t.after(async () => {
    server.closeAllConnections();
    await server.io.close();
    await require('../models/AuditEvent').flush();
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(db.getUri());
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  async function api(token, method, path, payload, status = 200, headers = {}) {
    if (path === '/orders' && method === 'POST' && !payload.clientOrderId) payload = { ...payload, clientOrderId: require('crypto').randomUUID() };
    const response = await fetch(base + '/api' + path, { method,
      headers: { Authorization: token ? 'Bearer ' + token : '', 'Content-Type': 'application/json', ...headers },
      body: payload && JSON.stringify(payload) });
    const data = await response.json();
    if (status && response.status !== status) throw Error(path + ' expected ' + status + ' received ' + response.status + ' ' + data.message);
    return { ...data, http: response.status };
  }
  const account = async (role, extra = {}) => signToken(await User.create({ role, name: role, email: role + '@example.test', ...extra }));
  const admin = await account('admin');
  const customer = await account('customer');
  async function register(id) {
    const email = id + '@example.test';
    const password = 'Only-for-tests-93';
    await Verification.create({ email, role: 'delivery', otp: require('../services/loginCodes').digest({ email }, 'delivery', '138791'), expiresAt: Date.now() + 60000 });
    const { verificationId } = await api(null, 'POST', '/otp/email/verify', { email, otp: '138791', role: 'delivery' });
    const { user } = await api(null, 'POST', '/delivery/register', {
      email, name: 'Test ' + id, password, verificationId, vehicleNumber: 'TN23AB1010', vehicleType: 'Bike',
      drivingLicence: 'TEST-LICENCE', phone: '9876543210',
      profileImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRaoAAAAASUVORK5CYII=',
    }, 201);
    await api(null, 'POST', '/delivery/login', { email, password }, 403);
    await api(admin, 'PATCH', '/admin/partners/' + user.id + '/approve');
    const result = await api(null, 'POST', '/delivery/login', { email, password });
    return result.token;
  }
  async function prepareKitchen(km) {
    const key = String(km).replace('.', '-');
    const restaurant = await Restaurant.create({ name: 'Kitchen ' + key, phone: '1234567890', address: 'Main Street', city: 'Coimbatore',
      branchCode: key, pickupLocation: { lng: origin.lng, lat: origin.lat + km * 1000 / 6378100 * 180 / Math.PI } });
    const restaurantToken = await account('restaurant', { restaurantId: restaurant.id, email: 'shop' + key + '@example.test' });
    const dish = await Dish.create({ restaurant: restaurant.id, category: 'Lunch', name: 'Rice', description: 'Lunch', slug: 'dish-' + key, image: 'x', price: 120 });
    const payload = { items: [{ dishId: dish.id, quantity: 1 }], customerInfo: { name: 'Customer', phone: '9999999999' },
      deliveryLocation, paymentMethod: 'COD' };
    return { restaurantToken, payload, restaurant };
  }
  async function checkout(km, ready = true) {
    const { restaurantToken, payload } = await prepareKitchen(km);
    const { order } = await api(customer, 'POST', '/orders', payload, 201);
    const kitchen = status => api(restaurantToken, 'PATCH', '/restaurants/me/orders/' + order._id, { status });
    if (ready) {
      await kitchen('Preparing');
      const result = await kitchen('Out for Delivery');
      return { order, payload, pickupOtp: result.order.pickupOtp, restaurantToken };
    }
    return { order, payload, kitchen, restaurantToken };
  }
  const online = token => api(token, 'PATCH', '/delivery/me/status', { ...origin, timestamp: Date.now(), online: true });
  return { base, api, prepareKitchen, checkout, online, admin, customer, register, account };
}
module.exports = { setup, origin, deliveryLocation };

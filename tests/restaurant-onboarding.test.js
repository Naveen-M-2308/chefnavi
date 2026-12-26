const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { setup } = require('./fixture');

test('Phase 29.1 restaurant onboarding: phone uniqueness, PIN code, rejection workflow, and image upload', async (t) => {
  const { base, api, admin, customer } = await setup(t);
  const OTPVerification = require('../models/OTPVerification');
  const Restaurant = require('../models/Restaurant');

  async function verifyEmail(email) {
    const doc = await OTPVerification.create({
      email,
      otp: crypto.createHash('sha256').update('otp').digest('hex'),
      role: 'restaurant',
      verified: true,
      expiresAt: Date.now() + 300000,
    });
    return doc._id.toString();
  }

  // 1. Invalid phone & invalid PIN code rejected
  const e1 = 'p291-a@chefnavi.test';
  await api(null, 'POST', '/restaurants/register', {
    ownerName: 'Owner A', email: e1, password: 'Password#123', restaurantName: 'Kitchen A',
    address: '100 Main Rd, Coimbatore', city: 'Coimbatore', pinCode: '560001', phone: '9876543210',
    verificationId: await verifyEmail(e1),
  }, 400);

  await api(null, 'POST', '/restaurants/register', {
    ownerName: 'Owner A', email: e1, password: 'Password#123', restaurantName: 'Kitchen A',
    address: '100 Main Rd, Coimbatore', city: 'Coimbatore', pinCode: '641001', phone: '12345',
    verificationId: await verifyEmail(e1),
  }, 400);

  // 2. Valid registration normalizes phone to +91 and stores string pinCode
  const reg1 = await api(null, 'POST', '/restaurants/register', {
    ownerName: 'Owner A', email: e1, password: 'Password#123', restaurantName: 'Kitchen A',
    address: '100 Main Rd, Coimbatore', city: 'Coimbatore', pinCode: '641001', phone: '98765 43210',
    verificationId: await verifyEmail(e1),
  }, 201);
  assert.equal(reg1.restaurant.pinCode, '641001');
  assert.equal(reg1.restaurant.phone, '+919876543210');
  assert.equal(reg1.restaurant.applicationStatus, 'pending');

  // 3. Duplicate phone (with +91 format) returns 409
  const e2 = 'p291-b@chefnavi.test';
  await api(null, 'POST', '/restaurants/register', {
    ownerName: 'Owner B', email: e2, password: 'Password#123', restaurantName: 'Kitchen B',
    address: '200 Main Rd, Madurai', city: 'Madurai', pinCode: '625001', phone: '+91 98765-43210',
    verificationId: await verifyEmail(e2),
  }, 409);

  // 4. Rejection requires meaningful reason, preserves record, hides from public, allows resubmit
  await api(admin, 'DELETE', `/admin/partners/${reg1.user.id}/reject`, { reason: 'no' }, 400);
  const rej = await api(admin, 'DELETE', `/admin/partners/${reg1.user.id}/reject`, {
    reason: 'Please update your exact Coimbatore street address and FSSAI details.',
  }, 200);
  assert.ok(rej.rejectionReason.includes('Coimbatore'));

  const pubList = await api(null, 'GET', '/restaurants');
  assert.equal(pubList.restaurants.some((r) => r._id === reg1.restaurant._id), false);

  const ownerLogin = await api(null, 'POST', '/auth/login', { email: e1, password: 'Password#123', portal: 'restaurant' }, 200);
  const ownerToken = ownerLogin.token;

  // Rejected restaurant cannot manage dishes (403)
  await api(ownerToken, 'GET', '/restaurants/me/dishes', undefined, 403);

  // Rejected restaurant views reason on dashboard & resubmits
  const dash = await api(ownerToken, 'GET', '/restaurants/me/dashboard', undefined, 200);
  assert.equal(dash.restaurant.applicationStatus, 'rejected');
  assert.ok(dash.restaurant.rejectionReason.includes('Coimbatore'));

  await api(ownerToken, 'PUT', '/restaurants/me/resubmit', {
    address: '100 Race Course Rd, Coimbatore', pinCode: '641018',
  }, 200);

  // Approve after resubmission
  await api(admin, 'PATCH', `/admin/partners/${reg1.user.id}/approve`, {}, 200);
  const approvedRest = await Restaurant.findById(reg1.restaurant._id);
  assert.equal(approvedRest.applicationStatus, 'approved');
  assert.equal(approvedRest.approvalHistory.length, 4); // pending, rejected, resubmitted, approved

  // Out-of-TN coordinates rejected (400)
  await api(ownerToken, 'PUT', '/restaurants/me/profile', { pickupLocation: { lat: 19.0760, lng: 72.8777 } }, 400);

  // 5. Image upload: unauthenticated (401), customer (403), invalid magic bytes (400), valid PNG (201), cross-restaurant delete (403)
  const prevCloud = {
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
  };
  process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
  process.env.CLOUDINARY_API_KEY = 'demo-key';
  process.env.CLOUDINARY_API_SECRET = 'demo-secret';
  const realFetch = global.fetch;
  const cloudMock = t.mock.method(global, 'fetch', async (url, opts) => {
    if (String(url).startsWith('https://api.cloudinary.com/')) {
      if (String(url).endsWith('/destroy')) return Response.json({ result: 'ok' });
      return Response.json({
        secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/sample.png',
        public_id: `chefnavi/restaurants/${reg1.restaurant._id}/dish/sample`,
      });
    }
    return realFetch(url, opts);
  });

  try {
    const makeMultipart = (buf, assetType = 'dish') => {
      const boundary = '----ChefNaviTestBoundary';
      const head = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="assetType"\r\n\r\n${assetType}\r\n` +
        `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="test.png"\r\nContent-Type: image/png\r\n\r\n`
      );
      const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
      return {
        boundary,
        body: Buffer.concat([head, buf, tail]),
      };
    };

    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const exeMagic = Buffer.from('MZ\x90\x00This is an executable');

    const unauthUp = await fetch(`${base}/api/restaurants/me/upload`, { method: 'POST' });
    assert.equal(unauthUp.status, 401);

    const custUp = await fetch(`${base}/api/restaurants/me/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${customer}` },
    });
    assert.equal(custUp.status, 403);

    const badMp = makeMultipart(exeMagic);
    const badUp = await fetch(`${base}/api/restaurants/me/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': `multipart/form-data; boundary=${badMp.boundary}`,
      },
      body: badMp.body,
    });
    assert.equal(badUp.status, 400);

    // Oversized (> 5 MB) rejected (413)
    const bigMp = makeMultipart(Buffer.concat([pngMagic, Buffer.alloc(5 * 1024 * 1024 + 100)]), 'logo');
    const bigUp = await fetch(`${base}/api/restaurants/me/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': `multipart/form-data; boundary=${bigMp.boundary}`,
      },
      body: bigMp.body,
    });
    assert.equal(bigUp.status, 413);

    const okMp = makeMultipart(pngMagic, 'dish');
    const okUp = await fetch(`${base}/api/restaurants/me/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': `multipart/form-data; boundary=${okMp.boundary}`,
      },
      body: okMp.body,
    });
    assert.equal(okUp.status, 201);
    const upJson = await okUp.json();
    assert.ok(upJson.url.startsWith('https://res.cloudinary.com/'));

    // Unconfigured permanent storage returns 503
    delete process.env.CLOUDINARY_CLOUD_NAME;
    const uncfgUp = await fetch(`${base}/api/restaurants/me/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
        'Content-Type': `multipart/form-data; boundary=${okMp.boundary}`,
      },
      body: okMp.body,
    });
    assert.equal(uncfgUp.status, 503);

    // Cross-restaurant image delete rejected (403)
    await api(ownerToken, 'DELETE', '/restaurants/me/upload', { publicId: 'chefnavi/restaurants/other-id/dish/x' }, 403);
    // Owner image delete succeeds (200)
    await api(ownerToken, 'DELETE', '/restaurants/me/upload', { publicId: upJson.publicId }, 200);
  } finally {
    cloudMock.mock.restore();
    for (const [k, v] of Object.entries(prevCloud)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

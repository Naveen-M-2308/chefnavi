const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { setup } = require('./fixture');
const User = require('../models/User');
const Session = require('../models/Session');
const AuditEvent = require('../models/AuditEvent');
const {
  BCRYPT_ROUNDS,
  isEncrypted,
  encryptField,
  decryptField,
  blindIndex,
  isBcryptHash,
  hashPassword,
  verifyPassword,
  maskEmail,
  maskPhone,
} = require('../services/crypto');
const { runMigration } = require('../scripts/migrate-encryption');

test('Database security, password hashing, AES-256-GCM PII encryption, token rotation and migration', { timeout: 120000 }, async t => {
  process.env.DATA_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
  process.env.DATA_LOOKUP_HMAC_KEY = crypto.randomBytes(32).toString('hex');
  process.env.DATA_ENCRYPTION_KEY_VERSION = '1';

  const { api, admin, customer } = await setup(t);

  await t.test('bcrypt hashes with 12 rounds, unique salts, 72-byte limit and double-hash prevention', async () => {
    assert.equal(BCRYPT_ROUNDS, 12);
    const h1 = await hashPassword('ChefNavi@2026');
    const h2 = await hashPassword('ChefNavi@2026');
    assert.ok(isBcryptHash(h1));
    assert.notEqual(h1, h2);
    assert.ok(h1.startsWith('$2b$12$') || h1.startsWith('$2a$12$'));
    assert.equal(await verifyPassword('ChefNavi@2026', h1), true);
    assert.equal(await verifyPassword('WrongPass@2026', h1), false);
    await assert.rejects(() => hashPassword(h1), /double-hash/i);
    await assert.rejects(() => hashPassword('a'.repeat(73)), /72 bytes/i);
  });

  await t.test('AES-256-GCM generates unique 12-byte IVs, rejects tampering and prevents double encryption', async () => {
    const plain = 'customer@chefnavi.test';
    const c1 = encryptField(plain);
    const c2 = encryptField(plain);
    assert.ok(isEncrypted(c1));
    assert.notEqual(c1, c2);
    assert.equal(encryptField(c1), c1);
    assert.equal(decryptField(c1), plain);

    const parts = c1.split(':');
    const iv = Buffer.from(parts[2], 'base64');
    assert.equal(iv.length, 12);
    const tampered = [...parts.slice(0, 4), Buffer.from('tampered').toString('base64')].join(':');
    assert.throws(() => decryptField(tampered));
  });

  await t.test('Keyed HMAC blind index supports encrypted email/phone lookup and hides raw PII in MongoDB', async () => {
    const email = 'pii.user@chefnavi.test';
    const phone = '+91 98765 43210';
    const hash = await hashPassword('StrongPass#99');
    const user = await User.create({
      name: 'Priya Dharshini',
      email,
      phone,
      address: '12, Avinashi Road, Coimbatore',
      passwordHash: hash,
    });

    const rawDoc = await mongoose.connection.db.collection('users').findOne({ _id: user._id });
    assert.equal(rawDoc.piiEncrypted, true);
    assert.ok(isEncrypted(rawDoc.email));
    assert.ok(isEncrypted(rawDoc.phone));
    assert.ok(isEncrypted(rawDoc.name));
    assert.notEqual(rawDoc.emailHash, crypto.createHash('sha256').update(email).digest('hex'));
    assert.equal(rawDoc.emailHash, blindIndex(email, 'email'));

    const foundByEmail = await User.findByEmail('  PII.USER@CHEFNAVI.TEST ');
    assert.equal(String(foundByEmail._id), String(user._id));
    assert.equal(foundByEmail.email, email);
    assert.equal(foundByEmail.passwordHash, undefined);

    const foundByPhone = await User.findByPhone('9876543210');
    assert.equal(String(foundByPhone._id), String(user._id));

    const googleUser = await User.create({
      name: 'OAuth Customer',
      email: 'oauth.only@chefnavi.test',
      googleId: 'google-sub-12345',
    });
    assert.equal(await googleUser.comparePassword('anything'), false);
  });

  await t.test('API responses redact passwordHash, admin masks PII by default and logs reveals', async () => {
    const maskedRes = await api(admin, 'GET', '/admin/customers');
    assert.equal(maskedRes.http, 200);
    assert.ok(maskedRes.customers.length >= 1);
    const first = maskedRes.customers[0];
    assert.equal(first.passwordHash, undefined);
    assert.equal(first.piiMasked, true);
    assert.ok(first.email.includes('*'));

    const revealRes = await api(admin, 'GET', '/admin/customers?reveal=1');
    assert.equal(revealRes.http, 200);
    assert.equal(revealRes.customers[0].piiMasked, false);
    await AuditEvent.flush();
    const audit = await AuditEvent.findOne({ resource: 'customers_pii' });
    assert.ok(audit);

    const forbidden = await api(customer, 'GET', '/admin/customers', undefined, 403);
    assert.equal(forbidden.http, 403);
  });

  await t.test('Refresh token rotation rejects reuse and password change revokes all sessions', async () => {
    const email = 'rotate@chefnavi.test';
    const reg = await api(null, 'POST', '/auth/register', { name: 'Rotate User', email, password: 'RotatePass#123' }, 201);
    assert.equal(reg.http, 201);
    assert.ok(reg.token);
    assert.ok(reg.refreshToken);
    assert.equal(reg.user.passwordHash, undefined);

    const rotated = await api(null, 'POST', '/auth/refresh', { refreshToken: reg.refreshToken });
    assert.equal(rotated.http, 200);
    assert.ok(rotated.token);
    assert.ok(rotated.refreshToken);
    assert.notEqual(rotated.refreshToken, reg.refreshToken);

    const replay = await api(null, 'POST', '/auth/refresh', { refreshToken: reg.refreshToken }, 401);
    assert.equal(replay.http, 401);

    const changed = await api(rotated.token, 'POST', '/auth/change-password', {
      currentPassword: 'RotatePass#123',
      newPassword: 'NewRotatePass#456',
    });
    assert.equal(changed.http, 200);
    assert.equal(await Session.countDocuments({ user: reg.user.id }), 0);

    const afterRevoke = await api(rotated.token, 'GET', '/auth/session');
    assert.equal(afterRevoke.http, 200);
    assert.equal(afterRevoke.user, null);
  });

  await t.test('Migration dry-run, apply, idempotency and rollback preserve records cleanly', async () => {
    const col = mongoose.connection.db.collection('users');
    const legacyId = new mongoose.Types.ObjectId();
    await col.insertOne({
      _id: legacyId,
      name: 'Legacy Customer',
      email: 'legacy.mig@chefnavi.test',
      phone: '+919876500000',
      passwordHash: await hashPassword('LegacyPass#123'),
      role: 'customer',
      piiEncrypted: false,
    });

    const dry = await runMigration({ apply: false });
    assert.ok(dry.pendingEncryption >= 1);
    const stillPlain = await col.findOne({ _id: legacyId });
    assert.equal(stillPlain.email, 'legacy.mig@chefnavi.test');

    const applied = await runMigration({ apply: true });
    assert.ok(applied.updated >= 1);
    const encDoc = await col.findOne({ _id: legacyId });
    assert.equal(encDoc.piiEncrypted, true);
    assert.ok(isEncrypted(encDoc.email));
    assert.equal(decryptField(encDoc.email), 'legacy.mig@chefnavi.test');

    const secondApply = await runMigration({ apply: true });
    assert.equal(secondApply.updated, 0);

    const rolled = await runMigration({ rollback: true });
    assert.ok(rolled.rolledBack >= 1);
    const restoredDoc = await col.findOne({ _id: legacyId });
    assert.equal(restoredDoc.piiEncrypted, false);
    assert.equal(restoredDoc.email, 'legacy.mig@chefnavi.test');
    assert.ok(maskEmail(restoredDoc.email).includes('*'));
    assert.ok(maskPhone(restoredDoc.phone).endsWith('0000'));
  });
});

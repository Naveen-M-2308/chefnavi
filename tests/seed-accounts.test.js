const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./fixture');
const User = require('../models/User');
const { isBcryptHash } = require('../services/crypto');
const { seedSecureAccounts } = require('../scripts/seedSecureAccounts');

test('Secure provisioning of admin, restaurant and delivery accounts with RBAC isolation', { timeout: 120000 }, async t => {
  const { api } = await setup(t);

  const seedEnv = {
    SEED_ADMIN_PASSWORD: 'AdminTest#Pass2026',
    SEED_RESTAURANT_PASSWORD: 'RestTest#Pass2026',
    SEED_DELIVERY_PASSWORD: 'RiderTest#Pass2026',
    NODE_ENV: 'test',
  };

  await t.test('Dry-run makes zero writes and apply creates hashed accounts with unique salts', async () => {
    const dry = await seedSecureAccounts({ apply: false, env: seedEnv });
    assert.equal(dry.mode, 'dry-run');
    assert.equal(dry.results.filter(r => r.action === 'dry-run-would-create').length, 3);
    assert.equal(await User.findByEmail('naveenamar23@gmail.com'), null);

    const applied = await seedSecureAccounts({ apply: true, env: seedEnv });
    assert.equal(applied.mode, 'apply');
    assert.equal(applied.results.filter(r => r.action === 'created').length, 3);

    const adminUser = await User.findByEmail('naveenamar23@gmail.com').select('+passwordHash');
    const restUser = await User.findByEmail('naveenkid2009@gmail.com').select('+passwordHash');
    const riderUser = await User.findByEmail('sarathi6730@gmail.com').select('+passwordHash');

    assert.ok(isBcryptHash(adminUser.passwordHash));
    assert.ok(isBcryptHash(restUser.passwordHash));
    assert.ok(isBcryptHash(riderUser.passwordHash));
    assert.notEqual(adminUser.passwordHash, restUser.passwordHash);
    assert.equal(adminUser.mustRotatePassword, true);
    assert.equal(restUser.mustRotatePassword, true);
    assert.equal(riderUser.mustRotatePassword, true);

    // Re-running apply preserves existing accounts and passwords without duplicating or resetting
    const secondRun = await seedSecureAccounts({
      apply: true,
      env: { ...seedEnv, SEED_RESTAURANT_PASSWORD: 'Different#Password99' },
    });
    assert.equal(secondRun.results.filter(r => r.action === 'exists-preserved').length, 3);
    const restAfter = await User.findByEmail('naveenkid2009@gmail.com').select('+passwordHash');
    assert.equal(restAfter.passwordHash, restUser.passwordHash);
  });

  await t.test('Role-based logins, wrong password rejection, password exclusion and cross-role isolation', async () => {
    // Admin login (MFA disabled in test env unless ADMIN_MFA_REQUIRED=true)
    const adminBad = await api(null, 'POST', '/auth/login', {
      email: 'naveenamar23@gmail.com',
      password: 'WrongPassword123',
    }, 401);
    assert.equal(adminBad.http, 401);

    const adminLogin = await api(null, 'POST', '/auth/login', {
      email: 'naveenamar23@gmail.com',
      password: seedEnv.SEED_ADMIN_PASSWORD,
    });
    assert.equal(adminLogin.user.role, 'admin');
    assert.equal(adminLogin.user.passwordHash, undefined);
    assert.equal(adminLogin.user.mustRotatePassword, true);

    // Restaurant login
    const restLogin = await api(null, 'POST', '/auth/login', {
      email: 'naveenkid2009@gmail.com',
      password: seedEnv.SEED_RESTAURANT_PASSWORD,
    });
    assert.equal(restLogin.user.role, 'restaurant');
    assert.equal(restLogin.user.passwordHash, undefined);

    // Delivery partner login (/delivery/login)
    const riderBad = await api(null, 'POST', '/delivery/login', {
      email: 'sarathi6730@gmail.com',
      password: 'WrongRiderPassword',
    }, 401);
    assert.equal(riderBad.http, 401);

    const riderLogin = await api(null, 'POST', '/delivery/login', {
      email: 'sarathi6730@gmail.com',
      password: seedEnv.SEED_DELIVERY_PASSWORD,
    });
    assert.equal(riderLogin.user.role, 'delivery');
    assert.equal(riderLogin.user.passwordHash, undefined);

    // Cross-role dashboard isolation
    await api(restLogin.token, 'GET', '/admin/customers', undefined, 403);
    await api(riderLogin.token, 'GET', '/admin/customers', undefined, 403);
    await api(riderLogin.token, 'GET', '/restaurants/me/dashboard', undefined, 403);
    await api(restLogin.token, 'GET', '/delivery/me/dashboard', undefined, 403);

    // Authorized dashboard access
    const adminDash = await api(adminLogin.token, 'GET', '/admin/customers');
    assert.equal(adminDash.http, 200);
    const restDash = await api(restLogin.token, 'GET', '/restaurants/me/dashboard');
    assert.equal(restDash.http, 200);
    const riderDash = await api(riderLogin.token, 'GET', '/delivery/me/dashboard');
    assert.equal(riderDash.http, 200);
  });
});

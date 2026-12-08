if(process.env.NODE_ENV!=='test'||process.env.DRIP_TEST_DATABASE_CONFIRM!=='DISPOSABLE'||!/^drip_test_[a-z0-9_]+$/.test(process.env.DB_NAME||'')||process.env.DATABASE_URL||process.env.DB_HOST!=='127.0.0.1')throw new Error('Run only through the disposable database test runner');
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-drip-auth-flow';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-drip-auth-flow';
process.env.RESET_TOKEN_OUTPUT = 'console';
process.env.SESSION_IDLE_MINUTES = '30';
process.env.LOGIN_RATE_LIMIT_MAX = '100';

const { default: app } = await import('../src/App.js');
const {
  AuditLog, PasswordResetToken, RefreshToken, Role, User, sequelize,
} = await import('../src/models/index.js');
const { runMigrations } = await import('../migrations/run.js');
const { hashPassword, verifyPassword } = await import('../src/utils/password.js');

function extractCookie(response, name) {
  const header = response.headers.getSetCookie().find(value => value.startsWith(`${name}=`));
  assert.ok(header, `Expected ${name} cookie`);
  return header.split(';', 1)[0];
}

test('authentication, session, password reset and administrator user management work with the database', async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Integration tests refuse to run against NODE_ENV=production');
  }
  sequelize.options.logging = false;
  await sequelize.authenticate();
  await runMigrations();

  const suffix = randomUUID();
  const adminEmail = `drip-admin-${suffix}@example.test`;
  const adminPassword = `Initial-${suffix}-123`;
  const resetPassword = `Changed-${suffix}-987`;
  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  const fieldRole = await Role.findOne({ where: { name: 'FieldOfficer' } });
  assert.ok(adminRole);
  assert.ok(fieldRole);

  const testUserIds = [];
  let server;
  let baseUrl;
  let adminCookie;

  async function request(path, options = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { ...(options.cookie ? { cookie: options.cookie } : {}), ...options.headers },
    });
  }

  async function login(identifier, password) {
    return request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
  }

  try {
    await Role.findOrCreate({
      where: { name: 'Admin' },
      defaults: { name: 'Admin', description: 'System Administrator' },
    });

    const admin = await User.create({
      username: `test-admin-${suffix.slice(0, 8)}`,
      email: adminEmail,
      full_name: 'DRIP Auth Test Administrator',
      role_id: adminRole.id,
      password_hash: await hashPassword(adminPassword),
    });
    testUserIds.push(admin.id);
    const lockedUser = await User.create({
      username: `locked-${suffix.slice(0, 8)}`,
      email: `locked-${suffix}@example.test`,
      full_name: 'DRIP Lockout Test User',
      role_id: fieldRole.id,
      password_hash: await hashPassword(adminPassword),
    });
    testUserIds.push(lockedUser.id);
    const inactiveUser = await User.create({
      username: `inactive-${suffix.slice(0, 8)}`,
      email: `inactive-${suffix}@example.test`,
      full_name: 'DRIP Inactive Test User',
      role_id: fieldRole.id,
      password_hash: await hashPassword(adminPassword),
      is_active: false,
    });
    testUserIds.push(inactiveUser.id);

    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const health = await request('/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).database, 'connected');

    const anonymousUsers = await request('/api/users');
    assert.equal(anonymousUsers.status, 401);

    const byUsername = await login(admin.username, adminPassword);
    assert.equal(byUsername.status, 200);
    const byUsernameResult = await byUsername.json();
    assert.equal(byUsernameResult.user.email, adminEmail);
    assert.equal(byUsername.headers.getSetCookie().some(cookie => /HttpOnly/i.test(cookie) && /SameSite=Strict/i.test(cookie)), true);
    adminCookie = `${extractCookie(byUsername, 'access_token')}; ${extractCookie(byUsername, 'refresh_token')}`;

    const persistentSession = await request('/api/auth/me', { cookie: adminCookie });
    assert.equal(persistentSession.status, 200);
    assert.equal((await persistentSession.json()).user.id, admin.id);

    const byEmail = await login(adminEmail, adminPassword);
    assert.equal(byEmail.status, 200);
    const wrongPassword = await login(admin.username, 'incorrect-password');
    assert.equal(wrongPassword.status, 401);
    const missingAccount = await login(`missing-${suffix}@example.test`, adminPassword);
    assert.equal(missingAccount.status, 401);
    assert.equal((await wrongPassword.json()).error, (await missingAccount.json()).error);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      assert.equal((await login(lockedUser.username, 'incorrect-password')).status, 401);
    }
    assert.equal((await login(lockedUser.username, 'incorrect-password')).status, 423);
    assert.equal((await login(lockedUser.username, adminPassword)).status, 423);
    await lockedUser.update({ failed_attempts: 0, locked_until: null });
    assert.equal((await login(inactiveUser.username, adminPassword)).status, 401);

    const protectedUsers = await request('/api/users', { cookie: adminCookie });
    assert.equal(protectedUsers.status, 200);
    assert.equal(Object.hasOwn((await protectedUsers.json()).users[0], 'password_hash'), false);

    const field = await User.create({
      username: `field-${suffix.slice(0, 8)}`,
      email: `field-${suffix}@example.test`,
      full_name: 'DRIP Auth Test Field Officer',
      role_id: fieldRole.id,
      password_hash: await hashPassword(adminPassword),
    });
    testUserIds.push(field.id);
    const fieldLogin = await login(field.username, adminPassword);
    assert.equal(fieldLogin.status, 200);
    const fieldCookie = extractCookie(fieldLogin, 'access_token');
    assert.equal((await request('/api/users', { cookie: fieldCookie })).status, 403);

    const rolesResponse = await request('/api/roles', { cookie: adminCookie });
    assert.equal(rolesResponse.status, 200);
    assert.deepEqual((await rolesResponse.json()).roles.map(role => role.key), [
      'Admin', 'Manager', 'Officer', 'FieldOfficer', 'Technician',
    ]);

    const createdResponse = await request('/api/users', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: 'DRIP Created Test User',
        username: `created-${suffix.slice(0, 8)}`,
        email: `created-${suffix}@example.test`,
        roleId: fieldRole.id,
        password: adminPassword,
      }),
    });
    assert.equal(createdResponse.status, 201);
    const created = (await createdResponse.json()).user;
    testUserIds.push(created.id);
    assert.equal(Object.hasOwn(created, 'password_hash'), false);
    assert.equal(await verifyPassword(adminPassword, (await User.findByPk(created.id)).password_hash), true);

    const duplicateEmail = await request('/api/users', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Duplicate Email User',
        username: `duplicate-${suffix.slice(0, 8)}`,
        email: created.email,
        roleId: fieldRole.id,
        password: adminPassword,
      }),
    });
    assert.equal(duplicateEmail.status, 409);

    const updated = await request(`/api/users/${created.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: 'DRIP Updated Test User' }),
    });
    assert.equal((await updated.json()).user.fullName, 'DRIP Updated Test User');

    const search = await request(`/api/users?search=${encodeURIComponent('Updated Test User')}`, { cookie: adminCookie });
    assert.deepEqual((await search.json()).users.map(user => user.id), [created.id]);
    const roleFilter = await request(`/api/users?roleId=${fieldRole.id}`, { cookie: adminCookie });
    assert.equal((await roleFilter.json()).users.some(user => user.id === created.id), true);

    const deactivated = await request(`/api/users/${created.id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal((await deactivated.json()).user.isActive, false);
    assert.equal((await login(created.username, adminPassword)).status, 401);
    const activated = await request(`/api/users/${created.id}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isActive: true }),
    });
    assert.equal((await activated.json()).user.isActive, true);
    assert.equal((await login(created.username, adminPassword)).status, 200);

    const previousError = console.error;
    let lastAdminProtection;
    console.error = () => {};
    try {
      lastAdminProtection = await request(`/api/users/${admin.id}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: false }),
      });
    } finally {
      console.error = previousError;
    }
    assert.equal(lastAdminProtection.status, 409);

    const resetRequests = await request('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: `nobody-${suffix}@example.test` }),
    });
    const previousInfo = console.info;
    let resetLink;
    console.info = message => {
      const match = String(message).match(/https?:\/\/\S+/);
      if (match) resetLink = match[0];
    };
    try {
      const existingReset = await request('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: adminEmail }),
      });
      assert.equal(existingReset.status, resetRequests.status);
      assert.deepEqual(await existingReset.json(), await resetRequests.json());
      const administrativeReset = await request(`/api/users/${admin.id}/reset-password`, {
        method: 'POST',
        cookie: adminCookie,
      });
      assert.equal(administrativeReset.status, 202);
    } finally {
      console.info = previousInfo;
    }
    assert.ok(resetLink);
    const resetToken = new URL(resetLink).searchParams.get('token');
    assert.ok(resetToken);

    const resetResult = await request('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword: resetPassword }),
    });
    assert.equal(resetResult.status, 200);
    assert.equal((await login(admin.username, adminPassword)).status, 401);
    const newLogin = await login(admin.username, resetPassword);
    assert.equal(newLogin.status, 200);
    adminCookie = `${extractCookie(newLogin, 'access_token')}; ${extractCookie(newLogin, 'refresh_token')}`;
    assert.equal((await request('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword: adminPassword }),
    })).status, 400);

    const refreshed = await request('/api/auth/refresh', {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(refreshed.status, 200);
    const oldRefreshCookie = extractCookie(newLogin, 'refresh_token');
    const rotatedCookie = `${extractCookie(refreshed, 'access_token')}; ${extractCookie(refreshed, 'refresh_token')}`;
    assert.equal((await request('/api/auth/refresh', { method: 'POST', cookie: oldRefreshCookie })).status, 401);
    assert.equal((await request('/api/auth/me', { cookie: rotatedCookie })).status, 200);

    const logout = await request('/api/auth/logout', { method: 'POST', cookie: rotatedCookie });
    assert.equal(logout.status, 200);
    assert.equal(logout.headers.getSetCookie().filter(cookie => /Expires=Thu, 01 Jan 1970/i.test(cookie)).length, 2);
    assert.equal((await request('/api/auth/me', { cookie: extractCookie(refreshed, 'access_token') })).status, 401);

    const accessOnlyLogin = await login(admin.username, resetPassword);
    assert.equal(accessOnlyLogin.status, 200);
    const accessOnlyCookie = extractCookie(accessOnlyLogin, 'access_token');
    assert.equal((await request('/api/auth/logout', { method: 'POST', cookie: accessOnlyCookie })).status, 200);
    assert.equal((await request('/api/auth/me', { cookie: accessOnlyCookie })).status, 401);
    assert.equal((await request('/uploads/nonexistent.jpg')).status, 401);

    const auditEntries = await AuditLog.findAll({
      where: { user_id: admin.id, entity: 'User' },
    });
    assert.equal(auditEntries.some(entry => entry.action === 'create'), true);
    assert.equal(auditEntries.some(entry => entry.action === 'update'), true);
    assert.equal(auditEntries.some(entry => entry.action === 'deactivate'), true);
    assert.equal(auditEntries.some(entry => entry.action === 'activate'), true);
    assert.equal(auditEntries.some(entry => entry.action === 'password_reset_requested'), true);
    assert.equal((await PasswordResetToken.count({ where: { user_id: admin.id } })) > 0, true);
  } finally {
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
    if (testUserIds.length) {
      await AuditLog.destroy({ where: { user_id: testUserIds } });
      await AuditLog.destroy({ where: { entity: 'User', entity_id: testUserIds } });
      await RefreshToken.destroy({ where: { user_id: testUserIds } });
      await PasswordResetToken.destroy({ where: { user_id: testUserIds } });
      await User.destroy({ where: { id: testUserIds } });
    }
    await sequelize.close();
  }
});

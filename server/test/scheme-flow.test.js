if(process.env.NODE_ENV!=='test'||process.env.DRIP_TEST_DATABASE_CONFIRM!=='DISPOSABLE'||!/^drip_test_[a-z0-9_]+$/.test(process.env.DB_NAME||'')||process.env.DATABASE_URL||process.env.DB_HOST!=='127.0.0.1')throw new Error('Run only through the disposable database test runner');
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Scheme Register integration tests refuse to run against NODE_ENV=production');
}
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-drip-schemes';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-drip-schemes';
process.env.LOGIN_RATE_LIMIT_MAX = '100';

const { default: app } = await import('../src/App.js');
const {
  AuditLog, District, Equipment, Province, RefreshToken, Role, Scheme,
  User, sequelize,
} = await import('../src/models/index.js');
const { hashPassword } = await import('../src/utils/password.js');
const { runMigrations } = await import('../migrations/run.js');

function getCookie(response, name) {
  const header = response.headers.getSetCookie().find(value => value.startsWith(`${name}=`));
  assert.ok(header, `Expected ${name} cookie`);
  return header.split(';', 1)[0];
}

test('Scheme Register validates, filters, paginates, authorizes, and audits against the database', async () => {
  await sequelize.authenticate();
  await runMigrations();
  const suffix = randomUUID();
  const name = `Scheme Register Test ${suffix.slice(0, 8)}`;
  const username = `scheme-admin-${suffix.slice(0, 8)}`;
  const password = `SchemeTest-${suffix}-123`;
  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  const fieldRole = await Role.findOne({ where: { name: 'FieldOfficer' } });
  assert.ok(adminRole);
  assert.ok(fieldRole);

  const createdSchemeIds = [];
  const createdUserIds = [];
  let province;
  let district;
  let server;
  let baseUrl;

  async function request(path, options = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { ...(options.cookie ? { cookie: options.cookie } : {}), ...options.headers },
    });
  }

  async function login(identifier) {
    return request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
  }

  try {
    province = await Province.create({ name: `Scheme Test Province ${suffix.slice(0, 8)}` });
    district = await District.create({ name: `Scheme Test District ${suffix.slice(0, 8)}`, province_id: province.id });

    const admin = await User.create({
      username,
      email: `scheme-admin-${suffix}@example.test`,
      full_name: 'Scheme Register Test Administrator',
      role_id: adminRole.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(admin.id);
    const fieldOfficer = await User.create({
      username: `scheme-field-${suffix.slice(0, 8)}`,
      email: `scheme-field-${suffix}@example.test`,
      full_name: 'Scheme Register Test Field Officer',
      role_id: fieldRole.id,
      province_id: province.id, district_id: district.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(fieldOfficer.id);

    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    assert.equal((await request('/api/schemes')).status, 401);
    const adminLogin = await login(admin.username);
    assert.equal(adminLogin.status, 200);
    const adminCookie = `${getCookie(adminLogin, 'access_token')}; ${getCookie(adminLogin, 'refresh_token')}`;

    const fieldLogin = await login(fieldOfficer.username);
    assert.equal(fieldLogin.status, 200);
    const fieldCookie = getCookie(fieldLogin, 'access_token');
    assert.equal((await request('/api/schemes', { cookie: fieldCookie })).status, 200);
    assert.equal((await request('/api/locations/provinces', { cookie: fieldCookie })).status, 200);
    assert.equal((await request('/api/schemes', {
      method: 'POST',
      cookie: fieldCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, districtId: district.id }),
    })).status, 403);

    const missingFields = await request('/api/schemes', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    assert.equal(missingFields.status, 400);

    const invalidCoordinates = await request('/api/schemes', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, districtId: district.id, gpsLat: 20 }),
    });
    assert.equal(invalidCoordinates.status, 400);

    const invalidStatus = await request('/api/schemes', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, districtId: district.id, status: 'Unverified' }),
    });
    assert.equal(invalidStatus.status, 400);

    const createdResponse = await request('/api/schemes', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name,
        districtId: district.id,
        ward: 'Ward 7',
        hectares: 12.5,
        farmerCount: 34,
        plotCount: 40,
        waterSource: 'Test dam',
        yearEstablished: 2005,
        gpsLat: -17.8,
        gpsLng: 31.2,
        status: 'Partially functional',
      }),
    });
    assert.equal(createdResponse.status, 201);
    const createdScheme = (await createdResponse.json()).scheme;
    createdSchemeIds.push(createdScheme.id);
    assert.equal(createdScheme.name, name);
    assert.equal(createdScheme.district.province.name, province.name);
    assert.equal(createdScheme.farmerCount, 34);

    const listResponse = await request(`/api/schemes?q=${encodeURIComponent(name)}&provinceId=${province.id}&districtId=${district.id}&status=Partially%20functional&page=1&pageSize=1`, { cookie: adminCookie });
    assert.equal(listResponse.status, 200);
    const listing = await listResponse.json();
    assert.deepEqual(listing.schemes.map(scheme => scheme.id), [createdScheme.id]);
    assert.equal(listing.pagination.totalItems, 1);
    assert.equal(listing.pagination.pageSize, 1);

    const invalidPage = await request('/api/schemes?page=0', { cookie: adminCookie });
    assert.equal(invalidPage.status, 400);

    const detailResponse = await request(`/api/schemes/${createdScheme.id}`, { cookie: adminCookie });
    assert.equal(detailResponse.status, 200);
    assert.equal((await detailResponse.json()).relatedRecords.equipmentCount, 0);

    const invalidPartialCoordinates = await request(`/api/schemes/${createdScheme.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gpsLat: null }),
    });
    assert.equal(invalidPartialCoordinates.status, 400);

    const updatedResponse = await request(`/api/schemes/${createdScheme.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: `${name} Updated`, status: 'Functional' }),
    });
    assert.equal(updatedResponse.status, 200);
    assert.equal((await updatedResponse.json()).scheme.status, 'Functional');

    const equipment = await Equipment.create({
      scheme_id: createdScheme.id,
      type: 'Pump',
      name: `Test equipment ${suffix.slice(0, 8)}`,
      condition: 'Good',
    });
    const blockedDelete = await request(`/api/schemes/${createdScheme.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(blockedDelete.status, 409);

    const emptySchemeResponse = await request('/api/schemes', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: `${name} Empty`, districtId: district.id }),
    });
    assert.equal(emptySchemeResponse.status, 201);
    const emptyScheme = (await emptySchemeResponse.json()).scheme;
    createdSchemeIds.push(emptyScheme.id);
    const deleted = await request(`/api/schemes/${emptyScheme.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(deleted.status, 200);
    createdSchemeIds.splice(createdSchemeIds.indexOf(emptyScheme.id), 1);

    const auditRows = await AuditLog.findAll({
      where: { user_id: admin.id, entity: 'Scheme', entity_id: createdScheme.id },
    });
    assert.equal(auditRows.some(row => row.action === 'create'), true);
    assert.equal(auditRows.some(row => row.action === 'update'), true);
    assert.equal(auditRows.some(row => row.action === 'delete'), false);

    await equipment.destroy();
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (createdSchemeIds.length) {
      await Equipment.destroy({ where: { scheme_id: createdSchemeIds } });
      await Scheme.destroy({ where: { id: createdSchemeIds } });
    }
    if (createdUserIds.length) {
      await AuditLog.destroy({ where: { user_id: createdUserIds } });
      await RefreshToken.destroy({ where: { user_id: createdUserIds } });
      await User.destroy({ where: { id: createdUserIds } });
    }
    if (district) await District.destroy({ where: { id: district.id } });
    if (province) {
      const schemeProvinceUsers = await province.countUsers();
      if (schemeProvinceUsers === 0) await Province.destroy({ where: { id: province.id } });
    }
    await sequelize.close();
  }
});

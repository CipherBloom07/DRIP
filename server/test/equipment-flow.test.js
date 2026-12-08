if(process.env.NODE_ENV!=='test'||process.env.DRIP_TEST_DATABASE_CONFIRM!=='DISPOSABLE'||!/^drip_test_[a-z0-9_]+$/.test(process.env.DB_NAME||'')||process.env.DATABASE_URL||process.env.DB_HOST!=='127.0.0.1')throw new Error('Run only through the disposable database test runner');
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Equipment integration tests refuse to run against NODE_ENV=production');
}
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-drip-equipment';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-drip-equipment';
process.env.LOGIN_RATE_LIMIT_MAX = '100';

const { default: app } = await import('../src/App.js');
const {
  AuditLog, District, Equipment, EquipmentService, Province, RefreshToken, Role, Scheme,
  User, sequelize,
} = await import('../src/models/index.js');
const { hashPassword } = await import('../src/utils/password.js');
const { runMigrations } = await import('../migrations/run.js');

function getCookie(response, name) {
  const header = response.headers.getSetCookie().find(value => value.startsWith(`${name}=`));
  assert.ok(header, `Expected ${name} cookie`);
  return header.split(';', 1)[0];
}

test('Equipment Register validates, filters, authorizes, and audits equipment and service records', async () => {
  sequelize.options.logging = false;
  await sequelize.authenticate();
  await runMigrations();

  const suffix = randomUUID();
  const password = `EquipmentTest-${suffix}-123`;
  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  const technicianRole = await Role.findOne({ where: { name: 'Technician' } });
  assert.ok(adminRole);
  assert.ok(technicianRole);

  const createdUserIds = [];
  const createdSchemeIds = [];
  const createdEquipmentIds = [];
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
    province = await Province.create({ name: `Equipment Test Province ${suffix.slice(0, 8)}` });
    district = await District.create({
      name: `Equipment Test District ${suffix.slice(0, 8)}`,
      province_id: province.id,
    });
    const scheme = await Scheme.create({
      name: `Equipment Test Scheme ${suffix.slice(0, 8)}`,
      district_id: district.id,
      status: 'Functional',
    });
    createdSchemeIds.push(scheme.id);

    const admin = await User.create({
      username: `equipment-admin-${suffix.slice(0, 8)}`,
      email: `equipment-admin-${suffix}@example.test`,
      full_name: 'Equipment Test Administrator',
      role_id: adminRole.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(admin.id);
    const technician = await User.create({
      username: `equipment-tech-${suffix.slice(0, 8)}`,
      email: `equipment-tech-${suffix}@example.test`,
      full_name: 'Equipment Test Technician',
      role_id: technicianRole.id,
      province_id: province.id, district_id: district.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(technician.id);

    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    assert.equal((await request('/api/equipment')).status, 401);
    const adminLogin = await login(admin.username);
    assert.equal(adminLogin.status, 200);
    const adminCookie = `${getCookie(adminLogin, 'access_token')}; ${getCookie(adminLogin, 'refresh_token')}`;
    const technicianLogin = await login(technician.username);
    assert.equal(technicianLogin.status, 200);
    const technicianCookie = getCookie(technicianLogin, 'access_token');

    assert.equal((await request('/api/equipment', { cookie: technicianCookie })).status, 200);
    assert.equal((await request('/api/equipment', {
      method: 'POST',
      cookie: technicianCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ schemeId: scheme.id, type: 'Pump', name: 'Forbidden pump' }),
    })).status, 403);

    const badInput = await request('/api/equipment', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ schemeId: scheme.id, type: 'Generator', name: 'Invalid type' }),
    });
    assert.equal(badInput.status, 400);

    const invalidScheme = await request('/api/equipment', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ schemeId: 999999999, type: 'Pump', name: 'Missing scheme pump' }),
    });
    assert.equal(invalidScheme.status, 400);

    const createdResponse = await request('/api/equipment', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemeId: scheme.id,
        type: 'Pump',
        name: `Irrigation pump ${suffix.slice(0, 8)}`,
        powerSource: 'Solar',
        condition: 'Good',
        installationDate: '2021-06-15',
        notes: 'Installed for the main intake.',
      }),
    });
    assert.equal(createdResponse.status, 201);
    const createdEquipment = (await createdResponse.json()).equipment;
    createdEquipmentIds.push(createdEquipment.id);
    assert.equal(createdEquipment.scheme.name, scheme.name);
    assert.equal(createdEquipment.scheme.district.province.name, province.name);
    assert.equal(createdEquipment.powerSource, 'Solar');

    const forbiddenService = await request(`/api/equipment/${createdEquipment.id}/services`, {
      method: 'POST',
      cookie: technicianCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        serviceDate: new Date().toISOString().slice(0, 10),
        description: 'Technician without edit permission',
      }),
    });
    assert.equal(forbiddenService.status, 403);

    const filteredResponse = await request(
      `/api/equipment?q=${encodeURIComponent('Irrigation pump')}&schemeId=${scheme.id}&type=Pump&condition=Good&page=1&pageSize=1`,
      { cookie: adminCookie },
    );
    assert.equal(filteredResponse.status, 200);
    const filtered = await filteredResponse.json();
    assert.deepEqual(filtered.equipment.map(item => item.id), [createdEquipment.id]);
    assert.equal(filtered.pagination.totalItems, 1);
    assert.equal(filtered.pagination.pageSize, 1);

    assert.equal((await request('/api/equipment?page=0', { cookie: adminCookie })).status, 400);
    assert.equal((await request('/api/equipment/not-a-number', { cookie: adminCookie })).status, 400);

    const emptyServices = await request(`/api/equipment/${createdEquipment.id}/services`, { cookie: adminCookie });
    assert.equal(emptyServices.status, 200);
    assert.deepEqual((await emptyServices.json()).services, []);

    const updateResponse = await request(`/api/equipment/${createdEquipment.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ condition: 'Fair', notes: 'Routine review required.' }),
    });
    assert.equal(updateResponse.status, 200);
    assert.equal((await updateResponse.json()).equipment.condition, 'Fair');

    const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const spoofedService = await request(`/api/equipment/${createdEquipment.id}/services`, {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        serviceDate: new Date().toISOString().slice(0, 10),
        description: 'Attempt to spoof service attribution.',
        performedBy: 'Someone else',
      }),
    });
    assert.equal(spoofedService.status, 400);

    const invalidService = await request(`/api/equipment/${createdEquipment.id}/services`, {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ serviceDate: futureDate, description: 'Future service' }),
    });
    assert.equal(invalidService.status, 400);

    const serviceResponse = await request(`/api/equipment/${createdEquipment.id}/services`, {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        serviceDate: new Date().toISOString().slice(0, 10),
        description: 'Cleaned and inspected pump intake.',
      }),
    });
    assert.equal(serviceResponse.status, 201);
    const service = (await serviceResponse.json()).service;
    assert.equal(service.performedBy, admin.full_name);

    const detailResponse = await request(`/api/equipment/${createdEquipment.id}`, { cookie: adminCookie });
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.equal(detail.equipment.id, createdEquipment.id);
    assert.equal(detail.services.length, 1);
    assert.equal(detail.services[0].description, 'Cleaned and inspected pump intake.');

    const auditRows = await AuditLog.findAll({ where: { user_id: admin.id } });
    assert.equal(auditRows.some(row => row.entity === 'Equipment' && row.action === 'create'), true);
    assert.equal(auditRows.some(row => row.entity === 'Equipment' && row.action === 'update'), true);
    assert.equal(auditRows.some(row => row.entity === 'EquipmentService' && row.action === 'create'), true);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (createdEquipmentIds.length) {
      await EquipmentService.destroy({ where: { equipment_id: createdEquipmentIds } });
      await Equipment.destroy({ where: { id: createdEquipmentIds } });
    }
    if (createdSchemeIds.length) await Scheme.destroy({ where: { id: createdSchemeIds } });
    if (createdUserIds.length) {
      await AuditLog.destroy({ where: { user_id: createdUserIds } });
      await RefreshToken.destroy({ where: { user_id: createdUserIds } });
      await User.destroy({ where: { id: createdUserIds } });
    }
    if (district) await District.destroy({ where: { id: district.id } });
    if (province) {
      const provinceUserCount = await province.countUsers();
      if (provinceUserCount === 0) await Province.destroy({ where: { id: province.id } });
    }
    await sequelize.close();
  }
});

if(process.env.NODE_ENV!=='test'||process.env.DRIP_TEST_DATABASE_CONFIRM!=='DISPOSABLE'||!/^drip_test_[a-z0-9_]+$/.test(process.env.DB_NAME||'')||process.env.DATABASE_URL||process.env.DB_HOST!=='127.0.0.1')throw new Error('Run only through the disposable database test runner');
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Inspection integration tests refuse to run against NODE_ENV=production');
}
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-drip-inspections';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-drip-inspections';
process.env.LOGIN_RATE_LIMIT_MAX = '100';

const { default: app } = await import('../src/App.js');
const {
  AuditLog, District, Inspection, InspectionItem, Photo, Province, RefreshToken, Role, Scheme,
  User, sequelize,
} = await import('../src/models/index.js');
const { hashPassword } = await import('../src/utils/password.js');
const { UPLOAD_DIR } = await import('../src/middleware/upload.js');
const { runMigrations } = await import('../migrations/run.js');
const sharp = (await import('sharp')).default;

function getCookie(response, name) {
  const header = response.headers.getSetCookie().find(value => value.startsWith(`${name}=`));
  assert.ok(header, `Expected ${name} cookie`);
  return header.split(';', 1)[0];
}

test('Inspections validate checklists, enforce permissions, filter records, and audit creation', async () => {
  sequelize.options.logging = false;
  await sequelize.authenticate();
  await runMigrations();

  const suffix = randomUUID();
  const password = `InspectionTest-${suffix}-123`;
  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  const fieldRole = await Role.findOne({ where: { name: 'FieldOfficer' } });
  const technicianRole = await Role.findOne({ where: { name: 'Technician' } });
  assert.ok(adminRole);
  assert.ok(fieldRole);
  assert.ok(technicianRole);

  const createdUserIds = [];
  const createdInspectionIds = [];
  const createdSchemeIds = [];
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
    province = await Province.create({ name: `Inspection Test Province ${suffix.slice(0, 8)}` });
    district = await District.create({
      name: `Inspection Test District ${suffix.slice(0, 8)}`,
      province_id: province.id,
    });
    const scheme = await Scheme.create({
      name: `Inspection Test Scheme ${suffix.slice(0, 8)}`,
      district_id: district.id,
      status: 'Functional',
    });
    createdSchemeIds.push(scheme.id);

    const admin = await User.create({
      username: `inspection-admin-${suffix.slice(0, 8)}`,
      email: `inspection-admin-${suffix}@example.test`,
      full_name: 'Inspection Test Administrator',
      role_id: adminRole.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(admin.id);
    const fieldOfficer = await User.create({
      username: `inspection-field-${suffix.slice(0, 8)}`,
      email: `inspection-field-${suffix}@example.test`,
      full_name: 'Inspection Test Field Officer',
      role_id: fieldRole.id,
      province_id: province.id, district_id: district.id,
      password_hash: await hashPassword(password),
    });
    createdUserIds.push(fieldOfficer.id);
    const technician = await User.create({
      username: `inspection-tech-${suffix.slice(0, 8)}`,
      email: `inspection-tech-${suffix}@example.test`,
      full_name: 'Inspection Test Technician',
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

    assert.equal((await request('/api/inspections')).status, 401);
    const adminLogin = await login(admin.username);
    assert.equal(adminLogin.status, 200);
    const adminCookie = `${getCookie(adminLogin, 'access_token')}; ${getCookie(adminLogin, 'refresh_token')}`;
    const fieldLogin = await login(fieldOfficer.username);
    assert.equal(fieldLogin.status, 200);
    const fieldCookie = getCookie(fieldLogin, 'access_token');
    const techLogin = await login(technician.username);
    assert.equal(techLogin.status, 200);
    const techCookie = getCookie(techLogin, 'access_token');
    assert.equal((await request('/api/inspections', { cookie: fieldCookie })).status, 200);
    assert.equal((await request('/api/inspections', { cookie: techCookie })).status, 403);

    const deniedCreate = await request('/api/inspections', {
      method: 'POST',
      cookie: techCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemeId: scheme.id,
        inspectionDate: new Date().toISOString().slice(0, 10),
        items: [{ itemName: 'Pump house', condition: 'Good' }],
      }),
    });
    assert.equal(deniedCreate.status, 403);

    const missingItems = await request('/api/inspections', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemeId: scheme.id,
        inspectionDate: new Date().toISOString().slice(0, 10),
        items: [],
      }),
    });
    assert.equal(missingItems.status, 400);

    const invalidCondition = await request('/api/inspections', {
      method: 'POST',
      cookie: adminCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemeId: scheme.id,
        inspectionDate: new Date().toISOString().slice(0, 10),
        items: [{ itemName: 'Pump house', condition: 'Broken' }],
      }),
    });
    assert.equal(invalidCondition.status, 400);

    const createdResponse = await request('/api/inspections', {
      method: 'POST',
      cookie: fieldCookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemeId: scheme.id,
        inspectionDate: new Date().toISOString().slice(0, 10),
        notes: 'Routine site inspection.',
        items: [
          { itemName: 'Pump house', condition: 'Good' },
          { itemName: 'Main intake', condition: 'Poor', notes: 'Debris is affecting flow.' },
        ],
      }),
    });
    assert.equal(createdResponse.status, 201);
    const createdInspection = (await createdResponse.json()).inspection;
    createdInspectionIds.push(createdInspection.id);
    assert.equal(createdInspection.overallCondition, 'Poor');
    assert.equal(createdInspection.officer.fullName, fieldOfficer.full_name);
    assert.equal(createdInspection.scheme.district.province.name, province.name);
    assert.equal(createdInspection.items.length, 2);

    const listResponse = await request(
      `/api/inspections?schemeId=${scheme.id}&overallCondition=Poor&page=1&pageSize=1`,
      { cookie: adminCookie },
    );
    assert.equal(listResponse.status, 200);
    const listing = await listResponse.json();
    assert.deepEqual(listing.inspections.map(inspection => inspection.id), [createdInspection.id]);
    assert.equal(listing.pagination.totalItems, 1);
    assert.equal((await request('/api/inspections?page=0', { cookie: adminCookie })).status, 400);

    const detailResponse = await request(`/api/inspections/${createdInspection.id}`, { cookie: adminCookie });
    assert.equal(detailResponse.status, 200);
    assert.equal((await detailResponse.json()).inspection.items[1].notes, 'Debris is affecting flow.');
    assert.equal((await request('/api/inspections/not-a-number', { cookie: adminCookie })).status, 400);

    const image = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 54, g: 120, b: 88 } },
    }).png().toBuffer();
    const photoForm = new FormData();
    photoForm.append('photos', new Blob([image], { type: 'image/png' }), 'site-photo.png');
    const uploadResponse = await request(`/api/inspections/${createdInspection.id}/photos`, {
      method: 'POST',
      cookie: adminCookie,
      body: photoForm,
    });
    assert.equal(uploadResponse.status, 201);
    const uploadedPhoto = (await uploadResponse.json()).photos[0];
    assert.equal(uploadedPhoto.mimeType, 'image/jpeg');
    assert.match(uploadedPhoto.url, /^\/uploads\/[a-f0-9]+\.jpg$/);

    const photoDetailResponse = await request(`/api/inspections/${createdInspection.id}`, { cookie: adminCookie });
    const inspectionWithPhoto = (await photoDetailResponse.json()).inspection;
    assert.equal(inspectionWithPhoto.photos.length, 1);
    assert.equal(inspectionWithPhoto.photos[0].originalName, 'site-photo.png');

    const audit = await AuditLog.findOne({
      where: { user_id: fieldOfficer.id, entity: 'Inspection', entity_id: createdInspection.id, action: 'create' },
    });
    assert.ok(audit);
    const photoAudit = await AuditLog.findOne({
      where: { user_id: admin.id, entity: 'Inspection', entity_id: createdInspection.id, action: 'upload_photos' },
    });
    assert.ok(photoAudit);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (createdInspectionIds.length) {
      const photos = await Photo.findAll({ where: { inspection_id: createdInspectionIds } });
      await Promise.all(photos.map(async photo => {
        try {
          await unlink(path.join(UPLOAD_DIR, photo.file_path));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }));
      await Photo.destroy({ where: { inspection_id: createdInspectionIds } });
      await InspectionItem.destroy({ where: { inspection_id: createdInspectionIds } });
      await Inspection.destroy({ where: { id: createdInspectionIds } });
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

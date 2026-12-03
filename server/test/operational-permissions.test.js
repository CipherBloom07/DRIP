import test from 'node:test';
import assert from 'node:assert/strict';
import { requirePermission } from '../src/middleware/rbac.js';

function permitted(role, permission) {
  let status = 200;
  let nextCalled = false;
  const res = { status(n) { status=n; return this; }, json() { return this; } };
  requirePermission(permission)({ user: role ? { role } : undefined }, res, () => { nextCalled=true; });
  return { status, nextCalled };
}
test('operational permissions protect privileged actions', () => {
  for (const permission of ['fault:assign','maintenance:create','audit:view','report:export']) {
    assert.equal(permitted('Admin',permission).nextCalled,true);
    assert.equal(permitted('Technician',permission).status,403);
    assert.equal(permitted('FieldOfficer',permission).status,403);
    assert.equal(permitted(null,permission).status,401);
  }
  assert.equal(permitted('Technician','fault:update').nextCalled,true);
  assert.equal(permitted('Technician','fault:close').status,403);
  assert.equal(permitted('FieldOfficer','fault:close').nextCalled,true);
  assert.equal(permitted('FieldOfficer','fault:update').status,403);
  assert.equal(permitted('Manager','audit:view').nextCalled,true);
  assert.equal(permitted('Officer','audit:view').status,403);
});

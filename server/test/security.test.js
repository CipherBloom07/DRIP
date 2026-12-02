import assert from 'node:assert/strict';
import test from 'node:test';
import { generate, generateSecret } from 'otplib';
import {
  sign2faChallenge,
  signAccessToken,
  verify2faChallenge,
  verifyAccessToken,
} from '../src/utils/jwt.js';
import { verifyTotpCode } from '../src/utils/totp.js';
import { requirePermission } from '../src/middleware/rbac.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-drip';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-drip';

test('2FA challenge tokens cannot be used as access tokens', () => {
  const challenge = sign2faChallenge(7);
  assert.equal(verify2faChallenge(challenge).sub, 7);
  assert.throws(() => verifyAccessToken(challenge), /purpose/);
});

test('access tokens cannot be used as 2FA challenges', () => {
  const accessToken = signAccessToken(7);
  assert.equal(verifyAccessToken(accessToken).sub, 7);
  assert.throws(() => verify2faChallenge(accessToken), /2FA challenge/);
});

test('TOTP verification accepts a current token and rejects malformed codes', async () => {
  const secret = generateSecret();
  const code = await generate({ secret });
  assert.equal(await verifyTotpCode(secret, code), true);
  const incorrectCode = code === '000000' ? '000001' : '000000';
  assert.equal(await verifyTotpCode(secret, incorrectCode), false);
  assert.equal(await verifyTotpCode(secret, '12345'), false);
  assert.equal(await verifyTotpCode('', code), false);
});

test('permission middleware rejects unknown roles without throwing', () => {
  let statusCode;
  let responseBody;
  let nextCalled = false;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  requirePermission('scheme:view')(
    { user: { role: 'Unknown' } },
    response,
    () => { nextCalled = true; }
  );

  assert.equal(statusCode, 403);
  assert.equal(responseBody.error, 'Forbidden: insufficient permissions');
  assert.equal(nextCalled, false);
});

test('permission middleware allows an Admin and rejects a missing role', () => {
  let nextCalled = false;
  let statusCode;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };

  requirePermission('scheme:view')({ user: { role: 'Admin' } }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);

  nextCalled = false;
  requirePermission('scheme:view')({}, response, () => { nextCalled = true; });
  assert.equal(statusCode, 401);
  assert.equal(nextCalled, false);
});

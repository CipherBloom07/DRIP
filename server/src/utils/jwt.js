import crypto from 'crypto';
import jwt from 'jsonwebtoken';

function getSecret(name) {
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} must be configured`);
  return secret;
}

export function signAccessToken(userId, sessionId) {
  const claims = { sub: userId, purpose: 'access' };
  if (sessionId !== undefined) claims.sid = sessionId;
  return jwt.sign(claims, getSecret('JWT_ACCESS_SECRET'), {
    expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
  });
}

export function sign2faChallenge(userId) {
  return jwt.sign({ sub: userId, purpose: '2fa-challenge' }, getSecret('JWT_ACCESS_SECRET'), {
    expiresIn: '5m',
  });
}

export function signRefreshToken(userId) {
  return jwt.sign({ sub: userId, jti: crypto.randomUUID() }, getSecret('JWT_REFRESH_SECRET'), {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  });
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, getSecret('JWT_ACCESS_SECRET'));
  if (payload.purpose !== 'access') throw new Error('Invalid access token purpose');
  return payload;
}

export function verify2faChallenge(token) {
  const payload = jwt.verify(token, getSecret('JWT_ACCESS_SECRET'));
  if (payload.purpose !== '2fa-challenge') throw new Error('Invalid 2FA challenge');
  return payload;
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getSecret('JWT_REFRESH_SECRET'));
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
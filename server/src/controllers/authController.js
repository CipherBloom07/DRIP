import { Op } from 'sequelize';
import { AuditLog, RefreshToken, Role, User, sequelize } from '../models/index.js';
import { verifyPassword, validatePasswordStrength, hashPassword } from '../utils/password.js';
import {
  signAccessToken, sign2faChallenge, signRefreshToken,
  verify2faChallenge, verifyRefreshToken, verifyAccessToken, hashToken,
} from '../utils/jwt.js';
import { verifyTotpCode } from '../utils/totp.js';
import { consumePasswordReset, issuePasswordReset } from '../services/passwordReset.js';

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function sessionExpiry() {
  const idleMinutes = Number.parseInt(process.env.SESSION_IDLE_MINUTES || '30', 10);
  if (!Number.isInteger(idleMinutes) || idleMinutes < 1) {
    throw new Error('SESSION_IDLE_MINUTES must be a positive integer');
  }
  return new Date(Date.now() + idleMinutes * 60 * 1000);
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    role: user.Role?.name,
    provinceId: user.province_id,
    districtId: user.district_id,
    lastLoginAt: user.last_login_at,
  };
}

function clearAuthCookies(res) {
  const { maxAge, ...clearOptions } = COOKIE_OPTS;
  res.clearCookie('access_token', clearOptions);
  res.clearCookie('refresh_token', clearOptions);
}

export async function login(req, res) {
  const identifier = typeof req.body.identifier === 'string' ? req.body.identifier.trim() : '';
  const { password } = req.body;
  if (!identifier || identifier.length > 254 || typeof password !== 'string' || password.length > 256) {
    return res.status(400).json({ error: 'Username/email and password required' });
  }

  const result = await sequelize.transaction(async transaction => {
    const user = await User.findOne({
      where: { [Op.or]: [{ username: identifier }, { email: identifier.toLowerCase() }] },
      include: [Role],
      transaction,
      lock: sequelize.getDialect() === 'postgres' ? { level: transaction.LOCK.UPDATE, of: User } : transaction.LOCK.UPDATE,
    });
    if (!user || !user.is_active) return { kind: 'invalid' };

    if (user.locked_until && user.locked_until > new Date()) {
      return { kind: 'locked', lockedUntil: user.locked_until };
    }

    if (!(await verifyPassword(password, user.password_hash))) {
      const attempts = (user.failed_attempts || 0) + 1;
      const threshold = Number.parseInt(process.env.LOCKOUT_THRESHOLD || '5', 10);
      const lockedUntil = attempts >= threshold
        ? new Date(Date.now() + Number.parseInt(process.env.LOCKOUT_MINUTES || '15', 10) * 60000)
        : null;
      await user.update({ failed_attempts: attempts, locked_until: lockedUntil }, { transaction });
      return lockedUntil ? { kind: 'locked', lockedUntil } : { kind: 'invalid' };
    }

    await user.update({ failed_attempts: 0, locked_until: null }, { transaction });
    return { kind: 'success', user };
  });

  if (result.kind === 'locked') {
    const minutes = Math.max(1, Math.ceil((result.lockedUntil - Date.now()) / 60000));
    return res.status(423).json({ error: `Account temporarily locked. Try again in ${minutes} minutes.` });
  }
  if (result.kind !== 'success') return res.status(401).json({ error: 'Invalid credentials' });

  const { user } = result;
  if (user.Role?.name === 'Admin' && user.totp_secret) {
    return res.json({ requires2fa: true, challengeToken: sign2faChallenge(user.id) });
  }

  await issueTokens(res, user);
  await user.update({ last_login_at: new Date() });
  await AuditLog.create({
    user_id: user.id,
    entity: 'User',
    entity_id: user.id,
    action: 'login',
    ip_address: req.ip,
  });
  return res.json({ user: publicUser(user) });
}

export async function verify2fa(req, res) {
  const { challengeToken, code } = req.body;
  let challenge;
  try {
    challenge = verify2faChallenge(challengeToken);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired 2FA challenge' });
  }

  const user = await User.findByPk(challenge.sub, { include: [Role] });
  if (!user || !user.is_active || user.Role?.name !== 'Admin' || !user.totp_secret) {
    return res.status(401).json({ error: 'Invalid or expired 2FA challenge' });
  }
  if (user.locked_until && user.locked_until > new Date()) {
    return res.status(423).json({ error: 'Account temporarily locked' });
  }
  if (!(await verifyTotpCode(user.totp_secret, code))) {
    await recordFailedAttempt(user);
    return res.status(401).json({ error: 'Invalid 2FA code' });
  }

  await user.update({ failed_attempts: 0, locked_until: null, last_login_at: new Date() });
  await issueTokens(res, user);
  await AuditLog.create({
    user_id: user.id,
    entity: 'User',
    entity_id: user.id,
    action: 'login',
    after_values: { method: 'two_factor' },
    ip_address: req.ip,
  });
  return res.json({ user: publicUser(user) });
}

export async function refresh(req, res) {
  const token = req.cookies?.refresh_token;
  if (!token) return res.status(401).json({ error: 'No refresh token' });
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Invalid refresh token' });
  }

  const result = await sequelize.transaction(async transaction => {
    const stored = await RefreshToken.findOne({
      where: { token_hash: hashToken(token), revoked: false },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!stored || stored.expires_at < new Date() || String(stored.user_id) !== String(payload.sub)) {
      return null;
    }

    const user = await User.findByPk(payload.sub, { include: [Role], transaction });
    if (!user || !user.is_active) return null;

    const nextRefresh = signRefreshToken(user.id);
    await stored.update({
      token_hash: hashToken(nextRefresh),
      expires_at: sessionExpiry(),
    }, { transaction });
    return { user, nextRefresh, sessionId: stored.id };
  });

  if (!result) {
    clearAuthCookies(res);
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
  res.cookie('access_token', signAccessToken(result.user.id, result.sessionId), {
    ...COOKIE_OPTS, maxAge: 15 * 60 * 1000,
  });
  res.cookie('refresh_token', result.nextRefresh, COOKIE_OPTS);
  return res.json({ user: publicUser(result.user) });
}

export async function logout(req, res) {
  const token = req.cookies?.refresh_token;
  if (token) {
    await RefreshToken.update({ revoked: true }, { where: { token_hash: hashToken(token) } });
  } else {
    const accessToken = req.cookies?.access_token ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null);
    if (accessToken) {
      try {
        const payload = verifyAccessToken(accessToken);
        if (payload.sid) await RefreshToken.update({ revoked: true }, { where: { id: payload.sid } });
      } catch {
        // Expired or malformed access tokens have no active session to revoke.
      }
    }
  }
  clearAuthCookies(res);
  return res.json({ message: 'Logged out' });
}

export async function forgotPassword(req, res) {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }

  const user = await User.findOne({ where: { email, is_active: true } });
  if (user) {
    try {
      await issuePasswordReset(user);
    } catch (error) {
      console.error('Password reset delivery failed.');
      if (process.env.NODE_ENV === 'development') console.error(error.message);
    }
  }
  return res.status(202).json({
    message: 'If an active account matches that email, password reset instructions will be sent.',
  });
}

export async function resetPassword(req, res) {
  const { token, newPassword } = req.body;
  if (typeof newPassword !== 'string' || !validatePasswordStrength(newPassword)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and contain letters and numbers' });
  }

  const reset = await consumePasswordReset({ token, newPassword, ip: req.ip });
  if (!reset) return res.status(400).json({ error: 'Invalid or expired password reset link' });
  clearAuthCookies(res);
  return res.json({ message: 'Password reset successfully. Sign in with your new password.' });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Current and new passwords are required' });
  }
  if (!validatePasswordStrength(newPassword)) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and contain letters and numbers' });
  }
  const user = await User.findByPk(req.user.id);
  if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
    return res.status(400).json({ error: 'Current password incorrect' });
  }
  await user.update({ password_hash: await hashPassword(newPassword) });
  await RefreshToken.update({ revoked: true }, { where: { user_id: user.id, revoked: false } });
  return res.json({ message: 'Password changed. Sign in again on other devices.' });
}

async function issueTokens(res, user) {
  const refresh = signRefreshToken(user.id);
  const session = await RefreshToken.create({
    user_id: user.id,
    token_hash: hashToken(refresh),
    expires_at: sessionExpiry(),
  });
  const access = signAccessToken(user.id, session.id);
  res.cookie('access_token', access, { ...COOKIE_OPTS, maxAge: 15 * 60 * 1000 });
  res.cookie('refresh_token', refresh, COOKIE_OPTS);
}

async function recordFailedAttempt(user) {
  const attempts = (user.failed_attempts || 0) + 1;
  const threshold = Number.parseInt(process.env.LOCKOUT_THRESHOLD || '5', 10);
  const locked = attempts >= threshold
    ? new Date(Date.now() + Number.parseInt(process.env.LOCKOUT_MINUTES || '15', 10) * 60000)
    : null;
  await user.update({ failed_attempts: attempts, locked_until: locked });
}

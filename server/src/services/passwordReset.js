import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { Op } from 'sequelize';
import { AuditLog, PasswordResetToken, RefreshToken, User, sequelize } from '../models/index.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { hashToken } from '../utils/jwt.js';

function expiryDate() {
  const minutes = Number.parseInt(process.env.RESET_TOKEN_TTL_MINUTES || '30', 10);
  return new Date(Date.now() + minutes * 60 * 1000);
}

async function deliverResetLink(user, token) {
  const resetUrl = new URL('/reset-password', process.env.CLIENT_URL || 'http://localhost:5173');
  resetUrl.searchParams.set('token', token);

  if (process.env.NODE_ENV !== 'production' && process.env.RESET_TOKEN_OUTPUT === 'console') {
    console.info(`DRIP local password-reset link (expires in ${process.env.RESET_TOKEN_TTL_MINUTES || '30'} minutes): ${resetUrl}`);
    return;
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    throw new Error('Password reset email delivery is not configured');
  }

  const port = Number.parseInt(process.env.SMTP_PORT || '587', 10);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });

  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: user.email,
    subject: 'Reset your DRIP password',
    text: `Use this one-time link to reset your DRIP password. It expires soon: ${resetUrl}`,
  });
}

export async function issuePasswordReset(user, { requestedBy = null, ip = null } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = expiryDate();

  const resetRecord = await sequelize.transaction(async transaction => {
    await PasswordResetToken.update(
      { consumed_at: new Date() },
      { where: { user_id: user.id, consumed_at: null }, transaction }
    );
    return PasswordResetToken.create({
      user_id: user.id,
      token_hash: hashToken(token),
      expires_at: expiresAt,
    }, { transaction });
  });

  try {
    await deliverResetLink(user, token);
  } catch (error) {
    await resetRecord.update({ consumed_at: new Date() });
    throw error;
  }

  if (requestedBy) {
    await AuditLog.create({
      user_id: requestedBy,
      entity: 'User',
      entity_id: user.id,
      action: 'password_reset_requested',
      after_values: { method: 'secure_token' },
      ip_address: ip,
    });
  }

  return expiresAt;
}

export async function consumePasswordReset({ token, newPassword, ip = null }) {
  if (typeof token !== 'string' || token.length !== 64 || !/^[a-f0-9]{64}$/i.test(token)) {
    return false;
  }
  if (!validatePasswordStrength(newPassword)) {
    return false;
  }

  const passwordHash = await hashPassword(newPassword);
  return sequelize.transaction(async transaction => {
    const resetRecord = await PasswordResetToken.findOne({
      where: {
        token_hash: hashToken(token),
        consumed_at: null,
        expires_at: { [Op.gt]: new Date() },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!resetRecord) return false;

    const user = await User.findByPk(resetRecord.user_id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || !user.is_active) return false;

    const consumedAt = new Date();
    await resetRecord.update({ consumed_at: consumedAt }, { transaction });
    await PasswordResetToken.update(
      { consumed_at: consumedAt },
      { where: { user_id: user.id, consumed_at: null, id: { [Op.ne]: resetRecord.id } }, transaction }
    );
    await user.update({
      password_hash: passwordHash,
      failed_attempts: 0,
      locked_until: null,
    }, { transaction });
    await RefreshToken.update(
      { revoked: true },
      { where: { user_id: user.id, revoked: false }, transaction }
    );
    await AuditLog.create({
      user_id: user.id,
      entity: 'User',
      entity_id: user.id,
      action: 'password_reset_completed',
      ip_address: ip,
    }, { transaction });
    return true;
  });
}

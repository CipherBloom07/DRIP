import { Op } from 'sequelize';
import { AuditLog, District, Province, RefreshToken, Role, User, sequelize } from '../models/index.js';
import { issuePasswordReset } from '../services/passwordReset.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';

const userFields = {
  fullName: 'full_name',
  username: 'username',
  email: 'email',
  roleId: 'role_id',
  provinceId: 'province_id',
  districtId: 'district_id',
};

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    role: user.Role?.name,
    roleId: user.role_id,
    provinceId: user.province_id,
    provinceName: user.Province?.name || null,
    districtId: user.district_id,
    districtName: user.District?.name || null,
    isActive: user.is_active,
    registrationPending: user.registration_pending,
    failedAttempts: user.failed_attempts,
    lockedUntil: user.locked_until,
    lastLoginAt: user.last_login_at,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function userIncludes() {
  return [
    { model: Role, attributes: ['id', 'name', 'description'] },
    { model: Province, as: 'Province', attributes: ['id', 'name'] },
    { model: District, as: 'District', attributes: ['id', 'name'] },
  ];
}

function isPositiveId(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

async function validateLocation(provinceId, districtId, transaction) {
  if (provinceId != null && !isPositiveId(provinceId)) return 'Province is invalid';
  if (districtId != null && !isPositiveId(districtId)) return 'District is invalid';
  if (districtId != null && provinceId == null) return 'A district must belong to a selected province';
  if (provinceId != null && !(await Province.findByPk(provinceId, { transaction }))) {
    return 'Province not found';
  }
  if (districtId != null) {
    const district = await District.findByPk(districtId, { transaction });
    if (!district || String(district.province_id) !== String(provinceId)) {
      return 'District does not belong to the selected province';
    }
  }
  return null;
}

async function ensureNotLastAdmin(user, changes, transaction, actingUserId) {
  const adminRole = await Role.findOne({ where: { name: 'Admin' }, transaction });
  if (!adminRole || user.role_id !== adminRole.id || !user.is_active) return;

  const removesAccess =
    changes.is_active === false ||
    (changes.role_id != null && Number(changes.role_id) !== adminRole.id);
  if (!removesAccess) return;

  if (String(user.id) === String(actingUserId)) {
    const error = new Error('You cannot remove your own active administrator access');
    error.status = 409;
    throw error;
  }

  const activeAdmins = await User.findAll({
    where: { role_id: adminRole.id, is_active: true },
    attributes: ['id'],
    order: [['id', 'ASC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (activeAdmins.length <= 1) {
    const error = new Error('The last active system administrator cannot be deactivated or reassigned');
    error.status = 409;
    throw error;
  }
}

function isDuplicateError(error) {
  return error.name === 'SequelizeUniqueConstraintError';
}

export async function listUsers(req, res) {
  const where = {};
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const roleId = req.query.roleId;
  const status = req.query.status;
  if (search) {
    const matcher = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
    where[Op.or] = [
      { full_name: { [matcher]: `%${search}%` } },
      { username: { [matcher]: `%${search}%` } },
      { email: { [matcher]: `%${search}%` } },
    ];
  }
  if (roleId && isPositiveId(roleId)) where.role_id = Number(roleId);
  if (status === 'active') where.is_active = true;
  if (status === 'inactive') where.is_active = false;

  const users = await User.findAll({
    where,
    include: userIncludes(),
    attributes: { exclude: ['password_hash', 'totp_secret'] },
    order: [['full_name', 'ASC']],
    limit: 200,
  });
  return res.json({ users: users.map(publicUser) });
}

export async function getUser(req, res) {
  const user = await User.findByPk(req.params.id, {
    include: userIncludes(),
    attributes: { exclude: ['password_hash', 'totp_secret'] },
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user: publicUser(user) });
}

export async function createUser(req, res) {
  const { fullName, username, email, roleId, provinceId = null, districtId = null, password } = req.body;
  if (
    typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 100 ||
    typeof username !== 'string' || !/^[a-zA-Z0-9._-]{3,50}$/.test(username) ||
    typeof email !== 'string' || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !isPositiveId(roleId) ||
    typeof password !== 'string' || !validatePasswordStrength(password)
  ) {
    return res.status(400).json({ error: 'Provide a valid name, username, email, role, and password (8+ characters with letters and numbers)' });
  }
  if (!(await Role.findByPk(roleId))) return res.status(400).json({ error: 'Role not found' });
  const locationError = await validateLocation(provinceId, districtId);
  if (locationError) return res.status(400).json({ error: locationError });

  try {
    const user = await sequelize.transaction(async transaction => {
      const created = await User.create({
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        role_id: Number(roleId),
        province_id: provinceId == null ? null : Number(provinceId),
        district_id: districtId == null ? null : Number(districtId),
        password_hash: await hashPassword(password),
      }, { transaction });
      await AuditLog.create({
        user_id: req.user.id,
        entity: 'User',
        entity_id: created.id,
        action: 'create',
        after_values: {
          username: created.username,
          email: created.email,
          role_id: created.role_id,
          province_id: created.province_id,
          district_id: created.district_id,
        },
        ip_address: req.ip,
      }, { transaction });
      return User.findByPk(created.id, {
        include: userIncludes(),
        attributes: { exclude: ['password_hash', 'totp_secret'] },
        transaction,
      });
    });
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (isDuplicateError(error)) return res.status(409).json({ error: 'Username or email is already in use' });
    throw error;
  }
}

export async function updateUser(req, res) {
  const changes = {};
  for (const [field, target] of Object.entries(userFields)) {
    if (Object.hasOwn(req.body, field)) changes[target] = req.body[field];
  }
  if (Object.keys(changes).length === 0 || Object.hasOwn(req.body, 'password') || Object.hasOwn(req.body, 'password_hash')) {
    return res.status(400).json({ error: 'Provide editable user details only; use the secure reset flow for passwords' });
  }

  try {
    const updatedUser = await sequelize.transaction(async transaction => {
      const user = await User.findByPk(req.params.id, {
        include: [Role],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!user) return null;

      if (changes.full_name !== undefined) {
        if (typeof changes.full_name !== 'string' || changes.full_name.trim().length < 2 || changes.full_name.trim().length > 100) {
          const error = new Error('Full name must be between 2 and 100 characters');
          error.status = 400;
          throw error;
        }
        changes.full_name = changes.full_name.trim();
      }
      if (changes.username !== undefined && (typeof changes.username !== 'string' || !/^[a-zA-Z0-9._-]{3,50}$/.test(changes.username))) {
        const error = new Error('Username must be 3-50 characters using letters, numbers, dots, underscores, or hyphens');
        error.status = 400;
        throw error;
      }
      if (changes.email !== undefined) {
        if (typeof changes.email !== 'string' || changes.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
          const error = new Error('A valid email address is required');
          error.status = 400;
          throw error;
        }
        changes.email = changes.email.trim().toLowerCase();
      }
      if (changes.role_id !== undefined) {
        if (!isPositiveId(changes.role_id) || !(await Role.findByPk(changes.role_id, { transaction }))) {
          const error = new Error('Role not found');
          error.status = 400;
          throw error;
        }
        changes.role_id = Number(changes.role_id);
      }
      if (changes.province_id !== undefined && changes.province_id !== null) changes.province_id = Number(changes.province_id);
      if (changes.district_id !== undefined && changes.district_id !== null) changes.district_id = Number(changes.district_id);
      const provinceId = changes.province_id === undefined ? user.province_id : changes.province_id;
      const districtId = changes.district_id === undefined ? user.district_id : changes.district_id;
      const locationError = await validateLocation(provinceId, districtId, transaction);
      if (locationError) {
        const error = new Error(locationError);
        error.status = 400;
        throw error;
      }

      await ensureNotLastAdmin(user, changes, transaction, req.user.id);
      const before = {
        full_name: user.full_name,
        username: user.username,
        email: user.email,
        role_id: user.role_id,
        province_id: user.province_id,
        district_id: user.district_id,
      };
      await user.update(changes, { transaction });
      await AuditLog.create({
        user_id: req.user.id,
        entity: 'User',
        entity_id: user.id,
        action: 'update',
        before_values: before,
        after_values: changes,
        ip_address: req.ip,
      }, { transaction });
      return User.findByPk(user.id, {
        include: userIncludes(),
        attributes: { exclude: ['password_hash', 'totp_secret'] },
        transaction,
      });
    });
    if (!updatedUser) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: publicUser(updatedUser) });
  } catch (error) {
    if (isDuplicateError(error)) return res.status(409).json({ error: 'Username or email is already in use' });
    throw error;
  }
}

export async function updateUserStatus(req, res) {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') return res.status(400).json({ error: 'isActive must be true or false' });

  const updatedUser = await sequelize.transaction(async transaction => {
    const user = await User.findByPk(req.params.id, {
      include: [Role],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!user) return null;

    await ensureNotLastAdmin(user, { is_active: isActive }, transaction, req.user.id);
    if(isActive && user.registration_pending && (user.Role?.name==='Admin'||!user.province_id))throw Object.assign(new Error('Assign a non-administrator role and province before approving this registration'),{status:400});
    await user.update({ is_active: isActive, ...(isActive?{registration_pending:false}:{}) }, { transaction });
    await AuditLog.create({
      user_id: req.user.id,
      entity: 'User',
      entity_id: user.id,
      action: isActive ? 'activate' : 'deactivate',
      before_values: { is_active: !isActive },
      after_values: { is_active: isActive },
      ip_address: req.ip,
    }, { transaction });

    if (!isActive) {
      await RefreshToken.update({ revoked: true }, { where: { user_id: user.id }, transaction });
    }
    return User.findByPk(user.id, {
      include: userIncludes(),
      attributes: { exclude: ['password_hash', 'totp_secret'] },
      transaction,
    });
  });
  if (!updatedUser) return res.status(404).json({ error: 'User not found' });
  return res.json({ user: publicUser(updatedUser) });
}

export async function requestUserPasswordReset(req, res) {
  const user = await User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!user.is_active) return res.status(409).json({ error: 'Cannot reset a deactivated account' });

  try {
    const expiresAt = await issuePasswordReset(user, { requestedBy: req.user.id, ip: req.ip });
    return res.status(202).json({ message: 'Password reset instructions sent', expiresAt });
  } catch (error) {
    console.error('Administrative password reset delivery failed:', error.message);
    return res.status(503).json({ error: 'Password reset delivery is unavailable. Check email configuration and try again.' });
  }
}

export async function disableUser(req, res) {
  req.body.isActive = false;
  return updateUserStatus(req, res);
}

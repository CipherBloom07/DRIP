import dotenv from 'dotenv';
import { Op } from 'sequelize';
import { sequelize, District, Province, Role, User } from './src/models/index.js';
import { runMigrations } from './migrations/run.js';
import { hashPassword, validatePasswordStrength } from './src/utils/password.js';

dotenv.config();

const roles = [
  { name: 'Admin', description: 'System Administrator' },
  { name: 'Manager', description: 'Department Manager / Director' },
  { name: 'Officer', description: 'Provincial / District Officer' },
  { name: 'FieldOfficer', description: 'Field Officer' },
  { name: 'Technician', description: 'Technician' },
];
const provinceNames = [
  'Mashonaland East', 'Mashonaland West', 'Masvingo', 'Manicaland', 'Midlands',
];
const districtNames = [
  { province: 'Mashonaland East', name: 'Murewa' },
  { province: 'Mashonaland East', name: 'Goromonzi' },
  { province: 'Mashonaland West', name: 'Chegutu' },
  { province: 'Masvingo', name: 'Masvingo Rural' },
  { province: 'Manicaland', name: 'Mutasa' },
  { province: 'Midlands', name: 'Kwekwe' },
];

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The development seed cannot run when NODE_ENV=production');
  }

  const username = process.env.DRIP_ADMIN_USERNAME?.trim();
  const email = process.env.DRIP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.DRIP_ADMIN_PASSWORD;
  const fullName = process.env.DRIP_ADMIN_FULL_NAME?.trim() || 'DRIP Development Administrator';
  if (!username || !email || !validatePasswordStrength(password)) {
    throw new Error('Set DRIP_ADMIN_USERNAME, DRIP_ADMIN_EMAIL, and a strong DRIP_ADMIN_PASSWORD before seeding');
  }
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('The development administrator username or email is invalid');
  }

  await sequelize.authenticate();
  await runMigrations();
  for (const role of roles) await Role.findOrCreate({ where: { name: role.name }, defaults: role });
  for (const name of provinceNames) await Province.findOrCreate({ where: { name } });
  for (const district of districtNames) {
    const province = await Province.findOne({ where: { name: district.province } });
    await District.findOrCreate({
      where: { province_id: province.id, name: district.name },
      defaults: { province_id: province.id, name: district.name },
    });
  }

  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  const existing = await User.findOne({
    where: { [Op.or]: [{ username }, { email }] },
  });
  if (existing) {
    if (existing.role_id !== adminRole.id) {
      throw new Error('The supplied administrator username or email is already assigned to a non-administrator account');
    }
    console.log('The configured development administrator already exists; no account or password was changed.');
    return;
  }

  await User.create({
    username,
    email,
    full_name: fullName,
    role_id: adminRole.id,
    password_hash: await hashPassword(password),
  });
  console.log('Development administrator created. The password was not printed or stored in source.');
}

seed()
  .catch(error => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());

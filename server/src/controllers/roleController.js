import { Role } from '../models/index.js';

const roleLabels = {
  Admin: 'System Administrator',
  Manager: 'Department Manager / Director',
  Officer: 'Provincial / District Officer',
  FieldOfficer: 'Field Officer',
  Technician: 'Technician',
};

export async function listRoles(req, res) {
  const roles = await Role.findAll({ order: [['id', 'ASC']] });
  return res.json({
    roles: roles.map(role => ({
      id: role.id,
      key: role.name,
      name: roleLabels[role.name] || role.name,
      description: role.description,
    })),
  });
}

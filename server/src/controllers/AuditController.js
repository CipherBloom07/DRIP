import { AuditLog, User } from '../models/index.js';

export async function listAuditLogs(req, res) {
  const { entity, user_id } = req.query;
  const where = {};
  if (entity) where.entity = entity;
  if (user_id) where.user_id = user_id;
  const logs = await AuditLog.findAll({
    where,
    include: [{ model: User, attributes: ['full_name', 'username'] }],
    order: [['created_at', 'DESC']],
    limit: 500,
  });
  res.json(logs);
}
import { AuditLog } from '../models/index.js';

export async function logAction({ userId, entity, entityId, action, before, after, ip, transaction }) {
  const options = transaction ? { transaction } : {};
  return AuditLog.create({
    user_id: userId || null,
    entity,
    entity_id: entityId || null,
    action,
    before_values: before || null,
    after_values: after || null,
    ip_address: ip || null,
  }, options);
}
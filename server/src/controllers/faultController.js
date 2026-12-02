import { Op } from 'sequelize';
import { Fault, FaultStatusLog, FaultPart, Scheme, Equipment, User, Role, Notification, Photo } from '../models/index.js';
import { logAction } from '../utils/audit.js';

const VALID_TRANSITIONS = {
  'Reported': ['Assigned', 'Closed'],
  'Assigned': ['In progress', 'Closed'],
  'In progress': ['Resolved'],
  'Resolved': ['Closed'],
  'Closed': [],
};

async function notify(userId, type, message) {
  await Notification.create({ user_id: userId, type, message });
}

export async function listFaults(req, res) {
  const { scheme_id, status, priority, assigned_to, from, to } = req.query;
  const where = {};
  if (scheme_id) where.scheme_id = scheme_id;
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (assigned_to) where.assigned_to = assigned_to;
  if (from || to) where.reported_date = { [Op.between]: [from || '1970-01-01', to || '2999-12-31'] };
  const faults = await Fault.findAll({
    where,
    include: [Scheme, Equipment, { model: User, as: 'reporter', attributes: ['full_name'] }, { model: User, as: 'technician', attributes: ['full_name'] }, FaultPart],
    order: [['created_at', 'DESC']],
  });
  res.json(faults);
}

export async function getFault(req, res) {
  const fault = await Fault.findByPk(req.params.id, {
    include: [Scheme, Equipment, { model: User, as: 'reporter' }, { model: User, as: 'technician' }, FaultPart, FaultStatusLog, Photo],
  });
  if (!fault) return res.status(404).json({ error: 'Fault not found' });
  res.json(fault);
}

export async function createFault(req, res) {
  const { scheme_id, equipment_id, priority, description } = req.body;
  const fault = await Fault.create({
    scheme_id, equipment_id: equipment_id || null, reported_by: req.user.id,
    priority, description, reported_date: new Date(), status: 'Reported',
  });
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'create', after: req.body, ip: req.ip });
  // Notify managers/officers of critical/high faults
  if (priority === 'Critical' || priority === 'High') {
    const managers = await User.findAll({ include: [{ model: Role, where: { name: 'Manager' } }], attributes: ['id'] });
    for (const m of managers) await notify(m.id, 'critical_fault', `New ${priority} fault reported: ${description.slice(0, 60)}`);
  }
  res.status(201).json(fault);
}

export async function assignFault(req, res) {
  const { assigned_to } = req.body;
  const fault = await Fault.findByPk(req.params.id);
  if (!fault) return res.status(404).json({ error: 'Fault not found' });
  const from = fault.status;
  await fault.update({ assigned_to, status: 'Assigned' });
  await FaultStatusLog.create({ fault_id: fault.id, user_id: req.user.id, from_status: from, to_status: 'Assigned' });
  await notify(assigned_to, 'fault_assigned', `You have been assigned a fault: ${fault.description.slice(0, 60)}`);
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'assign', ip: req.ip });
  res.json(fault);
}

export async function updateFaultStatus(req, res) {
  const { status, comment } = req.body;
  const fault = await Fault.findByPk(req.params.id);
  if (!fault) return res.status(404).json({ error: 'Fault not found' });
  const from = fault.status;
  if (!VALID_TRANSITIONS[from]?.includes(status)) {
    return res.status(400).json({ error: `Invalid transition from ${from} to ${status}` });
  }
  if (status === 'Closed' && fault.reported_by !== req.user.id && !['Admin', 'Manager', 'Officer'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only the reporter or a manager can close a fault' });
  }
  const data = { status };
  if ((status === 'Resolved' || status === 'Closed') && !fault.resolved_date) data.resolved_date = new Date();
  await fault.update(data);
  await FaultStatusLog.create({ fault_id: fault.id, user_id: req.user.id, from_status: from, to_status: status, comment });
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'status_change', before: { status: from }, after: { status }, ip: req.ip });
  res.json(fault);
}

export async function addPart(req, res) {
  const part = await FaultPart.create({ ...req.body, fault_id: req.params.id });
  const parts = await FaultPart.findAll({ where: { fault_id: req.params.id } });
  const total = parts.reduce((s, p) => s + parseFloat(p.unit_cost) * p.quantity, 0);
  await Fault.update({ total_cost: total }, { where: { id: req.params.id } });
  res.status(201).json(part);
}
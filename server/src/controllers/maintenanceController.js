import { Op } from 'sequelize';
import { MaintenanceTask, MaintenanceLog, Equipment, Scheme, User, Notification, sequelize } from '../models/index.js';
import { logAction } from '../utils/audit.js';

const FREQ_DAYS = { Once: 0, Weekly: 7, Monthly: 30, Quarterly: 90, Annually: 365 };

export async function listTasks(req, res) {
  const { status, equipment_id, assigned_to, overdue } = req.query;
  const where = {};
  if (status) where.status = status;
  if (equipment_id) where.equipment_id = equipment_id;
  if (assigned_to) where.assigned_to = assigned_to;
  if (overdue === 'true') { where.due_date = { [Op.lt]: new Date() }; where.status = { [Op.ne]: 'Completed' }; }
  const tasks = await MaintenanceTask.findAll({
    where,
    include: [Equipment, { model: User, as: 'assignee', attributes: ['full_name'] }, MaintenanceLog],
    order: [['due_date', 'ASC']],
  });
  res.json(tasks);
}

export async function createTask(req, res) {
  const { equipment_id, assigned_to, title, frequency = 'Once', due_date } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.length > 200 || !Object.hasOwn(FREQ_DAYS, frequency) || typeof due_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(due_date) || !Number.isFinite(Date.parse(due_date)) || new Date(due_date).toISOString().slice(0,10) !== due_date) return res.status(400).json({ error: 'Valid title, frequency and due date are required' });
  if (!equipment_id || !await Equipment.findByPk(equipment_id)) return res.status(400).json({ error: 'Equipment not found' });
  if (assigned_to && !await User.findOne({ where: { id: assigned_to, is_active: true } })) return res.status(400).json({ error: 'Assignee not found' });
  const task = await MaintenanceTask.create({ equipment_id, assigned_to: assigned_to || null, title: title.trim(), frequency, due_date, status: 'Pending' });
  await logAction({ userId: req.user.id, entity: 'MaintenanceTask', entityId: task.id, action: 'create', after: req.body, ip: req.ip });
  res.status(201).json(task);
}

export async function completeTask(req, res) {
  const { notes } = req.body;
  const result = await sequelize.transaction(async transaction => {
  const task = await MaintenanceTask.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!task) return { status: 404, body: { error: 'Task not found' } };
  if (task.status === 'Completed') return { status: 409, body: { error: 'Task already completed' } };
  if (req.user.role === 'Technician' && task.assigned_to !== req.user.id) return { status: 403, body: { error: 'Task is not assigned to you' } };
  if (req.body.expectedDueDate !== task.due_date) return { status: 409, body: { error: 'Task has changed; refresh and retry' } };
  await MaintenanceLog.create({ task_id: task.id, completed_date: new Date(), notes }, { transaction });
  if (task.frequency !== 'Once') {
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + FREQ_DAYS[task.frequency]);
    await task.update({ status: 'Pending', due_date: nextDue }, { transaction });
  } else {
    await task.update({ status: 'Completed' }, { transaction });
  }
  await logAction({ userId: req.user.id, entity: 'MaintenanceTask', entityId: task.id, action: 'complete', ip: req.ip, transaction });
  return { status: 200, body: task };
  });
  return res.status(result.status).json(result.body);
}

// Idempotent overdue processing; row locks prevent duplicate notifications.
export async function runOverdueCheck(today = new Date().toISOString().slice(0,10)) {
  const candidates = await MaintenanceTask.findAll({ attributes: ['id'], where: { status: 'Pending', due_date: { [Op.lt]: today } } });
  let changed = 0;
  for (const candidate of candidates) {
    changed += await sequelize.transaction(async transaction => {
      const task = await MaintenanceTask.findByPk(candidate.id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!task || task.status !== 'Pending' || task.due_date >= today) return 0;
      await task.update({ status: 'Overdue' }, { transaction });
      if (task.assigned_to) await Notification.create({ user_id: task.assigned_to, type: 'overdue_maintenance', message: `Overdue maintenance: ${task.title}` }, { transaction });
      await logAction({ entity: 'MaintenanceTask', entityId: task.id, action: 'overdue', before: { status: 'Pending' }, after: { status: 'Overdue' }, transaction });
      return 1;
    });
  }
  return changed;
}

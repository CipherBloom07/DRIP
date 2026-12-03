import { Op } from 'sequelize';
import { MaintenanceTask, MaintenanceLog, Equipment, Scheme, User, Notification } from '../models/index.js';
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
  const task = await MaintenanceTask.findByPk(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (task.status === 'Completed') return res.status(409).json({ error: 'Task already completed' });
  if (req.user.role === 'Technician' && task.assigned_to !== req.user.id) return res.status(403).json({ error: 'Task is not assigned to you' });
  await MaintenanceLog.create({ task_id: task.id, completed_date: new Date(), notes });
  if (task.frequency !== 'Once') {
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + FREQ_DAYS[task.frequency]);
    await task.update({ status: 'Pending', due_date: nextDue });
  } else {
    await task.update({ status: 'Completed' });
  }
  await logAction({ userId: req.user.id, entity: 'MaintenanceTask', entityId: task.id, action: 'complete', ip: req.ip });
  res.json(task);
}

// Daily job: mark overdue tasks and notify assignees
export async function runOverdueCheck() {
  const tasks = await MaintenanceTask.findAll({
    where: { status: 'Pending', due_date: { [Op.lt]: new Date() } },
    include: [{ model: Equipment, include: [Scheme] }],
  });
  for (const t of tasks) {
    await t.update({ status: 'Overdue' });
    if (t.assigned_to) {
      await Notification.create({ user_id: t.assigned_to, type: 'overdue_maintenance', message: `Overdue maintenance: ${t.title}` });
    }
  }
  console.log(`Overdue check: ${tasks.length} tasks marked overdue`);
}
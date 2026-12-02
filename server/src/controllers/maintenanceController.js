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
  if (overdue === 'true') where.due_date = { [Op.lt]: new Date() };
  const tasks = await MaintenanceTask.findAll({
    where,
    include: [Equipment, { model: User, as: 'assignee', attributes: ['full_name'] }, MaintenanceLog],
    order: [['due_date', 'ASC']],
  });
  res.json(tasks);
}

export async function createTask(req, res) {
  const task = await MaintenanceTask.create(req.body);
  await logAction({ userId: req.user.id, entity: 'MaintenanceTask', entityId: task.id, action: 'create', after: req.body, ip: req.ip });
  res.status(201).json(task);
}

export async function completeTask(req, res) {
  const { notes } = req.body;
  const task = await MaintenanceTask.findByPk(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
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
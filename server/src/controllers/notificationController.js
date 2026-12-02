import { Notification } from '../models/index.js';

export async function listNotifications(req, res) {
  const notifs = await Notification.findAll({ where: { user_id: req.user.id }, order: [['created_at', 'DESC']], limit: 50 });
  const unread = await Notification.count({ where: { user_id: req.user.id, is_read: false } });
  res.json({ notifications: notifs, unreadCount: unread });
}

export async function markRead(req, res) {
  await Notification.update({ is_read: true }, { where: { id: req.params.id, user_id: req.user.id } });
  res.json({ message: 'Marked as read' });
}

export async function markAllRead(req, res) {
  await Notification.update({ is_read: true }, { where: { user_id: req.user.id } });
  res.json({ message: 'All marked as read' });
}
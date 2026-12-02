import express from 'express';
import { listNotifications, markRead, markAllRead } from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('notification:view'), listNotifications);
router.patch('/:id/read', requirePermission('notification:view'), markRead);
router.post('/read-all', requirePermission('notification:view'), markAllRead);

export default router;
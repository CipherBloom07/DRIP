import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { listNotifications, markRead, markAllRead, notificationCount } from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/count',requirePermission('notification:view'),asyncHandler(notificationCount));
router.get('/', requirePermission('notification:view'), asyncHandler(listNotifications));
router.patch('/:id/read', requirePermission('notification:view'), asyncHandler(markRead));
router.post('/read-all', requirePermission('notification:view'), asyncHandler(markAllRead));

export default router;
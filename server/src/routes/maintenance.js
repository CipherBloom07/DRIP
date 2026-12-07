import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { listTasks, createTask, completeTask, rescheduleTask, cancelTask } from '../controllers/maintenanceController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('maintenance:view'), asyncHandler(listTasks));
router.post('/', requirePermission('maintenance:create'), asyncHandler(createTask));
router.post('/:id/reschedule', requirePermission('maintenance:create'), asyncHandler(rescheduleTask));
router.post('/:id/cancel', requirePermission('maintenance:create'), asyncHandler(cancelTask));
router.post('/:id/complete', requirePermission('maintenance:complete'), asyncHandler(completeTask));

export default router;
import express from 'express';
import { listTasks, createTask, completeTask } from '../controllers/maintenanceController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('maintenance:view'), listTasks);
router.post('/', requirePermission('maintenance:create'), createTask);
router.post('/:id/complete', requirePermission('maintenance:complete'), completeTask);

export default router;
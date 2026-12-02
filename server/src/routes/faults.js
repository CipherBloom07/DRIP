import express from 'express';
import { listFaults, getFault, createFault, assignFault, updateFaultStatus, addPart } from '../controllers/faultController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('fault:view'), listFaults);
router.get('/:id', requirePermission('fault:view'), getFault);
router.post('/', requirePermission('fault:report'), createFault);
router.post('/:id/assign', requirePermission('fault:assign'), assignFault);
router.patch('/:id/status', requirePermission('fault:update', 'fault:close'), updateFaultStatus);
router.post('/:id/parts', requirePermission('fault:update'), addPart);

export default router;
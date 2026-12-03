import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { listFaults, getFault, createFault, assignFault, updateFaultStatus, addPart } from '../controllers/faultController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('fault:view'), asyncHandler(listFaults));
router.get('/:id', requirePermission('fault:view'), asyncHandler(getFault));
router.post('/', requirePermission('fault:report'), asyncHandler(createFault));
router.post('/:id/assign', requirePermission('fault:assign'), asyncHandler(assignFault));
router.patch('/:id/status', (req, res, next) => requirePermission(req.body?.status === 'Closed' ? 'fault:close' : 'fault:update')(req, res, next), asyncHandler(updateFaultStatus));
router.post('/:id/parts', requirePermission('fault:update'), asyncHandler(addPart));

export default router;
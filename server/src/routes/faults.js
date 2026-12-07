import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { listFaults, getFault, createFault, assignFault, updateFaultStatus, addPart, verifyRepair, uploadRepairEvidence, getRepairEvidence } from '../controllers/faultController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

import { upload } from '../middleware/upload.js';
const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('fault:view'), asyncHandler(listFaults));
router.get('/:id', requirePermission('fault:view'), asyncHandler(getFault));
router.post('/', requirePermission('fault:report'), asyncHandler(createFault));
router.post('/:id/assign', requirePermission('fault:assign'), asyncHandler(assignFault));
router.patch('/:id/status', (req, res, next) => requirePermission(req.body?.status === 'Closed' ? 'fault:close' : 'fault:update')(req, res, next), asyncHandler(updateFaultStatus));
router.post('/:id/verify', requirePermission('fault:close'), asyncHandler(verifyRepair));
router.post('/:id/evidence', requirePermission('fault:update'), upload.array('photos',10), asyncHandler(uploadRepairEvidence));
router.get('/:id/evidence/:photoId', requirePermission('fault:view'), asyncHandler(getRepairEvidence));
router.post('/:id/parts', requirePermission('fault:update'), asyncHandler(addPart));

export default router;
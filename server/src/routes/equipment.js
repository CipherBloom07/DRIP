import express from 'express';
import {
  addService, createEquipment, getEquipment, listEquipment, listServices, updateEquipment,
} from '../controllers/equipmentController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('equipment:view'), asyncHandler(listEquipment));
router.get('/:id/services', requirePermission('equipment:view'), asyncHandler(listServices));
router.get('/:id', requirePermission('equipment:view'), asyncHandler(getEquipment));
router.post('/', requirePermission('equipment:edit'), asyncHandler(createEquipment));
router.put('/:id', requirePermission('equipment:edit'), asyncHandler(updateEquipment));
router.post('/:id/services', requirePermission('equipment:edit'), asyncHandler(addService));

export default router;
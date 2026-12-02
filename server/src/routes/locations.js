import express from 'express';
import { listDistricts, listProvinces } from '../controllers/locationController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);
router.get('/provinces', requirePermission('scheme:view'), asyncHandler(listProvinces));
router.get('/provinces/:provinceId/districts', requirePermission('scheme:view'), asyncHandler(listDistricts));

export default router;

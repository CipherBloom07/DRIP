import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { monthlyStatus, faultRepairReport, equipmentConditionReport } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate, requirePermission('report:export'));

router.get('/monthly-status', asyncHandler(monthlyStatus));
router.get('/fault-repair', asyncHandler(faultRepairReport));
router.get('/equipment-condition', asyncHandler(equipmentConditionReport));

export default router;
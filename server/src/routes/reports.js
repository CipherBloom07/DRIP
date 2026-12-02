import express from 'express';
import { monthlyStatus, faultRepairReport, equipmentConditionReport } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate, requirePermission('report:export'));

router.get('/monthly-status', monthlyStatus);
router.get('/fault-repair', faultRepairReport);
router.get('/equipment-condition', equipmentConditionReport);

export default router;
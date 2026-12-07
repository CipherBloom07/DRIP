import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getStats, getMapData, getHistoricalBaseline, getActivity } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { listHistoricalRecords,linkHistoricalRecord } from '../controllers/historicalReconciliationController.js';
import { requirePermission, requireRole } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/activity',requirePermission('dashboard:view'),asyncHandler(getActivity));
router.get('/stats', requirePermission('dashboard:view'), asyncHandler(getStats));
router.get('/map', requirePermission('dashboard:view'), asyncHandler(getMapData));

router.get('/historical', requirePermission('dashboard:view'), asyncHandler(getHistoricalBaseline));

router.get('/historical/records',requireRole('Admin'),asyncHandler(listHistoricalRecords));
router.post('/historical/link',requireRole('Admin'),asyncHandler(linkHistoricalRecord));
export default router;
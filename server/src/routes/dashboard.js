import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getStats, getMapData } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/stats', requirePermission('dashboard:view'), asyncHandler(getStats));
router.get('/map', requirePermission('dashboard:view'), asyncHandler(getMapData));

export default router;
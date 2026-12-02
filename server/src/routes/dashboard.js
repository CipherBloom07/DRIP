import express from 'express';
import { getStats, getMapData } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/stats', requirePermission('dashboard:view'), getStats);
router.get('/map', requirePermission('dashboard:view'), getMapData);

export default router;
import express from 'express';
import { listAuditLogs } from '../controllers/AuditController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate, requirePermission('audit:view'));

router.get('/', listAuditLogs);

export default router;
import express from 'express';
import { listRoles } from '../controllers/roleController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireRole } from '../middleware/rbac.js';

const router = express.Router();

router.get('/', authenticate, requireRole('Admin'), asyncHandler(listRoles));

export default router;

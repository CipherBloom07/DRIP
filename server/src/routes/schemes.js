import express from 'express';
import { listSchemes, getScheme, createScheme, updateScheme, deleteScheme } from '../controllers/schemeController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

import { listCandidates, approveCandidate } from '../controllers/schemeCandidateController.js';
import { requireRole } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('scheme:view'), asyncHandler(listSchemes));
router.get('/candidates', requireRole('Admin'), asyncHandler(listCandidates));
router.post('/candidates/:id/approve', requireRole('Admin'), asyncHandler(approveCandidate));
router.get('/:id', requirePermission('scheme:view'), asyncHandler(getScheme));
router.post('/', requirePermission('scheme:edit'), asyncHandler(createScheme));
router.put('/:id', requirePermission('scheme:edit'), asyncHandler(updateScheme));
router.delete('/:id', requirePermission('scheme:edit'), asyncHandler(deleteScheme));

export default router;
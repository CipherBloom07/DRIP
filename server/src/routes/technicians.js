import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { listScopedPersonnel } from '../utils/scopedPersonnel.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

// Any user who can assign faults needs the list of technicians
router.get('/', authenticate, requirePermission('fault:assign'), asyncHandler(async (req, res) => {
  const techs=await listScopedPersonnel(req.user,['Technician']);
  res.json(techs);
}));

export default router;

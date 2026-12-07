import express from 'express';
import {
  createInspection,
  generateInspectionFaults,
  getInspection,
  listInspections,
  uploadPhotos,
} from '../controllers/inspectionController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

router.use(authenticate);
router.get('/', requirePermission('inspection:view'), asyncHandler(listInspections));
router.get('/:id', requirePermission('inspection:view'), asyncHandler(getInspection));
router.post('/', requirePermission('inspection:create'), asyncHandler(createInspection));
router.post('/:id/faults', requirePermission('inspection:view','fault:report'), asyncHandler(generateInspectionFaults));
router.post('/:id/photos', requirePermission('inspection:create'), upload.array('photos', 10), asyncHandler(uploadPhotos));

export default router;

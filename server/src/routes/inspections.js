import express from 'express';
import {
  createInspection,
  listInspectionOfficers,scheduleInspection,submitScheduledInspection,reviewInspection,changeInspectionSchedule,
  generateInspectionFaults,
  getInspection,
  listInspections,
  uploadPhotos,
} from '../controllers/inspectionController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireRole } from '../middleware/rbac.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

router.use(authenticate);
router.get('/', requirePermission('inspection:view'), asyncHandler(listInspections));
router.get('/officers',requireRole('Admin','Manager','Officer'),asyncHandler(listInspectionOfficers));
router.post('/schedule',requireRole('Admin','Manager','Officer'),asyncHandler(scheduleInspection));
router.post('/:id/schedule',requireRole('Admin','Manager','Officer'),asyncHandler(changeInspectionSchedule));
router.post('/:id/submit',requirePermission('inspection:create'),asyncHandler(submitScheduledInspection));
router.post('/:id/review',requireRole('Admin','Manager','Officer'),asyncHandler(reviewInspection));
router.get('/:id', requirePermission('inspection:view'), asyncHandler(getInspection));
router.post('/', requirePermission('inspection:create'), asyncHandler(createInspection));
router.post('/:id/faults', requirePermission('inspection:view','fault:report'), asyncHandler(generateInspectionFaults));
router.post('/:id/photos', requirePermission('inspection:create'), upload.array('photos', 10), asyncHandler(uploadPhotos));

export default router;

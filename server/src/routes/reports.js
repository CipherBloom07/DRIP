import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { monthlyStatus, faultRepairReport, equipmentConditionReport, maintenanceReport, inspectionReport, consolidatedPerformance } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';
import {listSchedules,createSchedule,disableSchedule,getArchivedReport} from '../controllers/scheduledReportController.js';
import { requirePermission,requireRole } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticate, requirePermission('report:export'));

router.get('/consolidated-performance',asyncHandler(consolidatedPerformance));
router.get('/monthly-status', asyncHandler(monthlyStatus));
router.get('/fault-repair', asyncHandler(faultRepairReport));
router.get('/equipment-condition', asyncHandler(equipmentConditionReport));

router.get('/maintenance-completions',asyncHandler(maintenanceReport));
router.get('/approved-inspections',asyncHandler(inspectionReport));
router.get('/schedules',requireRole('Admin'),asyncHandler(listSchedules));
router.post('/schedules',requireRole('Admin'),asyncHandler(createSchedule));
router.post('/schedules/:id/disable',requireRole('Admin'),asyncHandler(disableSchedule));
router.get('/archive/:id',requireRole('Admin'),asyncHandler(getArchivedReport));
export default router;
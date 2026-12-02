import express from 'express';
import {
  listUsers, getUser, createUser, updateUser, updateUserStatus,
  disableUser, requestUserPasswordReset,
} from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

router.use(authenticate, requireRole('Admin'));

router.get('/', asyncHandler(listUsers));
router.get('/:id', asyncHandler(getUser));
router.post('/', asyncHandler(createUser));
router.put('/:id', asyncHandler(updateUser));
router.patch('/:id/status', asyncHandler(updateUserStatus));
router.post('/:id/disable', asyncHandler(disableUser));
router.post('/:id/reset-password', asyncHandler(requestUserPasswordReset));

export default router;
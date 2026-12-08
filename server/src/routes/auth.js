import express from 'express';
import {register} from '../controllers/registrationController.js';
import { login, verify2fa, refresh, logout, changePassword, forgotPassword, resetPassword } from '../controllers/authController.js';
import { loginLimiter, passwordResetLimiter } from '../middleware/rateLimit.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

router.post('/register', passwordResetLimiter, asyncHandler(register));
router.post('/login', loginLimiter, asyncHandler(login));
router.post('/2fa/verify', loginLimiter, asyncHandler(verify2fa));
router.post('/refresh', asyncHandler(refresh));
router.post('/logout', asyncHandler(logout));
router.post('/change-password', authenticate, asyncHandler(changePassword));
router.post('/forgot-password', passwordResetLimiter, asyncHandler(forgotPassword));
router.post('/reset-password', passwordResetLimiter, asyncHandler(resetPassword));
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

export default router;
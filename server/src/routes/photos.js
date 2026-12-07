import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { serveEvidence } from '../controllers/evidenceController.js';
const router=express.Router();
router.get('/:id',authenticate,asyncHandler(serveEvidence));
export default router;

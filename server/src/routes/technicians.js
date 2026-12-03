import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { User, Role } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

// Any user who can assign faults needs the list of technicians
router.get('/', authenticate, requirePermission('fault:assign'), asyncHandler(async (req, res) => {
  const techs = await User.findAll({
    include: [{ model: Role, where: { name: 'Technician' }, attributes: [] }],
    attributes: ['id', 'full_name', 'username'],
    where: { is_active: true },
    order: [['full_name', 'ASC']],
  });
  res.json(techs);
}));

export default router;

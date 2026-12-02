import express from 'express';
import { Photo } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// Serve a photo by id (authenticated)
router.get('/:id', async (req, res) => {
  const photo = await Photo.findByPk(req.params.id);
  if (!photo) return res.status(404).json({ error: 'Photo not found' });
  res.redirect(`/uploads/${photo.file_path}`);
});

export default router;
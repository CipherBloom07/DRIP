import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { protectWriteOrigin } from './middleware/writeOrigin.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { notFound, errorHandler } from './middleware/error.js';
import { asyncHandler } from './middleware/asyncHandler.js';
import { authenticate } from './middleware/auth.js';
import { requirePermission } from './middleware/rbac.js';
import { serveEvidence } from './controllers/evidenceController.js';
import { sequelize } from './models/index.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import schemeRoutes from './routes/schemes.js';
import equipmentRoutes from './routes/equipment.js';
import inspectionRoutes from './routes/inspections.js';
import faultRoutes from './routes/faults.js';
import maintenanceRoutes from './routes/maintenance.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';
import auditRoutes from './routes/audit.js';
import notificationRoutes from './routes/notifications.js';
import photoRoutes from './routes/photos.js';
import technicianRoutes from './routes/technicians.js';
import roleRoutes from './routes/roles.js';
import locationRoutes from './routes/locations.js';

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/api', protectWriteOrigin, apiLimiter);
app.use('/api', (req,res,next)=>{res.set('Cache-Control','no-store');next();});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/locations', locationRoutes);
app.get('/api/health', asyncHandler(async (req, res) => {
  await sequelize.authenticate();
  res.json({ status: 'ok', database: 'connected' });
}));
app.use('/api/schemes', schemeRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/faults', faultRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/technicians', technicianRoutes);

// Serve uploaded photos
app.get('/uploads/:filename', authenticate, asyncHandler(serveEvidence));
app.use('/uploads', notFound);

if (process.env.NODE_ENV === 'production') {
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  app.use('/api', notFound);
  app.use('/uploads', notFound);
  app.use(express.static(dist, { index: false }));
  app.get('*', (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(dist, 'index.html'), error => { if (error) next(error); });
  });
}
app.use(notFound);
app.use(errorHandler);

export default app;
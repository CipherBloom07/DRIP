import 'dotenv/config';
import { existsSync } from 'node:fs';
import { assertCurrentSchema } from './utils/migrationStatus.js';
import { validateProductionEnvironment } from './config/production.js';
import { verifyPassword } from './utils/password.js';

async function start() {
  validateProductionEnvironment();
  const production = process.env.NODE_ENV === 'production';
  if (production && !existsSync(new URL('../../client/dist/index.html', import.meta.url))) throw new Error('Frontend build missing; run npm run build');
  const { default: app } = await import('./App.js');
  const { sequelize, User, Role } = await import('./models/index.js');
  try {
    await sequelize.authenticate();
    console.log('Database connected.');
    if (!production) {
      const { runMigrations } = await import('../migrations/run.js');
      await runMigrations();
    } else {
      await assertCurrentSchema(sequelize);
      const admins = await User.findAll({ where: { is_active: true }, include: [{ model: Role, where: { name: 'Admin' } }] });
      if (!admins.length) throw new Error('Provision an authorized administrator before production startup');
      for (const admin of admins) if (await verifyPassword('Admin123', admin.password_hash)) throw new Error('Rotate the development administrator password before production startup');
    }
    const port = Number(process.env.PORT || 5000);
    const server = app.listen(port, process.env.BIND_HOST || (production ? '127.0.0.1' : '0.0.0.0'));
    server.once('error', async error => {
      console.error('API startup failed:', error.code === 'EADDRINUSE' ? 'Port ' + port + ' already in use; stop the existing instance.' : error.message);
      await sequelize.close();
      process.exitCode = 1;
    });
    let overdueTimer, overdueRunning;
    const checkOverdue = async () => {
      if (closing || overdueRunning) return;
      overdueRunning = (async () => {
        try {
          const { runOverdueCheck } = await import('./controllers/maintenanceController.js');
          const count = await runOverdueCheck();
          if (count) console.log('Maintenance tasks marked overdue: ' + count);
        } catch (error) { console.error('Overdue maintenance check failed:', error.message); }
        try { const {runInspectionReminders}=await import('./controllers/inspectionController.js'); await runInspectionReminders(); } catch(error){console.error('Inspection reminder check failed:',error.message);}
        try { const {runFaultEscalations}=await import('./controllers/escalationController.js'); const sent=await runFaultEscalations(); if(sent)console.log('Critical fault escalation notifications: '+sent); } catch(error){console.error('Critical fault escalation failed:',error.message);}
        try {const {runInspectionReviewReminders}=await import('./controllers/inspectionReviewReminderController.js');await runInspectionReviewReminders();}catch(error){console.error('Inspection review notification check failed:',error.message);}
        try {const {runScheduledReports}=await import('./controllers/scheduledReportController.js');await runScheduledReports();}catch(error){console.error('Scheduled report monitor failed:',error.message);}
      })();
      try { await overdueRunning; } finally { overdueRunning = undefined; }
    };
    server.once('listening', () => {
      console.log('DRIP API running on port ' + port);
      if (process.env.MAINTENANCE_MONITOR !== 'false' && (production || process.env.MAINTENANCE_MONITOR === 'true')) {
        overdueTimer = setInterval(checkOverdue, 60 * 60 * 1000);
        overdueTimer.unref();
        void checkOverdue();
      }
    });
    let closing = false;
    const shutdown = () => {
      if (closing) return;
      closing = true;
      clearInterval(overdueTimer);
      const timeout = setTimeout(() => process.exit(1), 10000);
      timeout.unref();
      server.close(async () => {
        try { await overdueRunning; await sequelize.close(); } finally { clearTimeout(timeout); process.exit(0); }
      });
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    await sequelize.close();
    throw error;
  }
}
start().catch(error => { console.error('Failed to start server:', error.message); process.exitCode = 1; });

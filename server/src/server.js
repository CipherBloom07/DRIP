import dotenv from 'dotenv';
import app from './App.js';
import { sequelize } from './models/index.js';
import { runMigrations } from '../migrations/run.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await sequelize.authenticate();
    console.log('Database connected.');
    await runMigrations();
    app.listen(PORT, () => console.log(`DRIP API running on port ${PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
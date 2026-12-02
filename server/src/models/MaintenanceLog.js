import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const MaintenanceLog = sequelize.define('MaintenanceLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  task_id: { type: DataTypes.INTEGER, allowNull: false },
  completed_date: { type: DataTypes.DATEONLY, allowNull: false },
  notes: { type: DataTypes.TEXT },
}, { tableName: 'maintenance_logs', updatedAt: false });

export default MaintenanceLog;
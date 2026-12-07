import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const MaintenanceTask = sequelize.define('MaintenanceTask', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  equipment_id: { type: DataTypes.INTEGER, allowNull: false },
  assigned_to: { type: DataTypes.INTEGER },
  title: { type: DataTypes.STRING(200), allowNull: false },
  frequency: {
    type: DataTypes.ENUM('Once', 'Weekly', 'Monthly', 'Quarterly', 'Annually'),
    allowNull: false,
    defaultValue: 'Once',
  },
  due_date: { type: DataTypes.DATEONLY, allowNull: false },
  revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  cancelled_at: { type: DataTypes.DATE },
  cancelled_by: { type: DataTypes.INTEGER },
  cancellation_reason: { type: DataTypes.TEXT },
  status: {
    type: DataTypes.ENUM('Pending', 'Overdue', 'Completed'),
    allowNull: false,
    defaultValue: 'Pending',
  },
}, { tableName: 'maintenance_tasks' });

export default MaintenanceTask;

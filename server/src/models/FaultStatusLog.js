import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const FaultStatusLog = sequelize.define('FaultStatusLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  fault_id: { type: DataTypes.INTEGER, allowNull: false },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  from_status: { type: DataTypes.STRING(50) },
  to_status: { type: DataTypes.STRING(50), allowNull: false },
  comment: { type: DataTypes.TEXT },
}, { tableName: 'fault_status_logs', updatedAt: false });

export default FaultStatusLog;
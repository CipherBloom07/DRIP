import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const AuditLog = sequelize.define('AuditLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER },
  entity: { type: DataTypes.STRING(100), allowNull: false },
  entity_id: { type: DataTypes.INTEGER },
  action: { type: DataTypes.STRING(50), allowNull: false },
  before_values: { type: DataTypes.JSON },
  after_values: { type: DataTypes.JSON },
  ip_address: { type: DataTypes.STRING(50) },
}, { tableName: 'audit_logs', updatedAt: false });

export default AuditLog;
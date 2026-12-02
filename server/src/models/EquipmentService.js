import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const EquipmentService = sequelize.define('EquipmentService', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  equipment_id: { type: DataTypes.INTEGER, allowNull: false },
  service_date: { type: DataTypes.DATEONLY, allowNull: false },
  description: { type: DataTypes.TEXT },
  performed_by: { type: DataTypes.STRING(100) },
}, { tableName: 'equipment_services', timestamps: false });

export default EquipmentService;
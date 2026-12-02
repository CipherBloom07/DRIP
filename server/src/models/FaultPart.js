import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const FaultPart = sequelize.define('FaultPart', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  fault_id: { type: DataTypes.INTEGER, allowNull: false },
  part_name: { type: DataTypes.STRING(150), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  unit_cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
}, { tableName: 'fault_parts', timestamps: false });

export default FaultPart;
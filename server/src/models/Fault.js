import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Fault = sequelize.define('Fault', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  scheme_id: { type: DataTypes.INTEGER, allowNull: false },
  inspection_item_id: { type: DataTypes.INTEGER, unique: true },
  equipment_id: { type: DataTypes.INTEGER },
  reported_by: { type: DataTypes.INTEGER, allowNull: false },
  assigned_to: { type: DataTypes.INTEGER },
  priority: {
    type: DataTypes.ENUM('Low', 'Medium', 'High', 'Critical'),
    allowNull: false,
    defaultValue: 'Medium',
  },
  status: {
    type: DataTypes.ENUM('Reported', 'Assigned', 'In progress', 'Resolved', 'Closed'),
    allowNull: false,
    defaultValue: 'Reported',
  },
  description: { type: DataTypes.TEXT, allowNull: false },
  reported_date: { type: DataTypes.DATEONLY, allowNull: false },
  resolved_date: { type: DataTypes.DATEONLY },
  total_cost: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
}, { tableName: 'faults' });

export default Fault;
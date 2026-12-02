import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Equipment = sequelize.define('Equipment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  scheme_id: { type: DataTypes.INTEGER, allowNull: false },
  type: {
    type: DataTypes.ENUM('Pump', 'Motor', 'Canal', 'Pipe', 'Gate', 'Other'),
    allowNull: false,
  },
  name: { type: DataTypes.STRING(150), allowNull: false },
  power_source: { type: DataTypes.STRING(100) },
  condition: {
    type: DataTypes.ENUM('Good', 'Fair', 'Poor'),
    allowNull: false,
    defaultValue: 'Good',
  },
  installation_date: { type: DataTypes.DATEONLY },
  notes: { type: DataTypes.TEXT },
}, { tableName: 'equipment' });

export default Equipment;
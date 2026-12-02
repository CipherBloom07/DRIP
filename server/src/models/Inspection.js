import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Inspection = sequelize.define('Inspection', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  scheme_id: { type: DataTypes.INTEGER, allowNull: false },
  officer_id: { type: DataTypes.INTEGER, allowNull: false },
  inspection_date: { type: DataTypes.DATEONLY, allowNull: false },
  overall_condition: {
    type: DataTypes.ENUM('Good', 'Fair', 'Poor'),
    allowNull: false,
    defaultValue: 'Good',
  },
  notes: { type: DataTypes.TEXT },
}, { tableName: 'inspections' });

export default Inspection;
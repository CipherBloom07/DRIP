import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const InspectionItem = sequelize.define('InspectionItem', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  inspection_id: { type: DataTypes.INTEGER, allowNull: false },
  item_name: { type: DataTypes.STRING(150), allowNull: false },
  condition: {
    type: DataTypes.ENUM('Good', 'Fair', 'Poor'),
    allowNull: false,
    defaultValue: 'Good',
  },
  notes: { type: DataTypes.TEXT },
}, { tableName: 'inspection_items', timestamps: false });

export default InspectionItem;
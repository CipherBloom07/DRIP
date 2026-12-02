import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const District = sequelize.define('District', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  province_id: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: false },
}, { tableName: 'districts', timestamps: false });

export default District;
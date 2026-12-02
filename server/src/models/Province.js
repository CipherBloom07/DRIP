import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Province = sequelize.define('Province', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
}, { tableName: 'provinces', timestamps: false });

export default Province;
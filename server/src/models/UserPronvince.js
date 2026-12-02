import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const UserProvince = sequelize.define('UserProvince', {
  user_id: { type: DataTypes.INTEGER, primaryKey: true },
  province_id: { type: DataTypes.INTEGER, primaryKey: true },
}, { tableName: 'user_provinces', timestamps: false });

export default UserProvince;
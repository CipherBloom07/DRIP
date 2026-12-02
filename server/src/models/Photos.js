import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Photo = sequelize.define('Photo', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  file_path: { type: DataTypes.STRING(500), allowNull: false },
  mime_type: { type: DataTypes.STRING(100), allowNull: false },
  file_size: { type: DataTypes.INTEGER },
  original_name: { type: DataTypes.STRING(255) },
  uploaded_by: { type: DataTypes.INTEGER, allowNull: false },
  inspection_id: { type: DataTypes.INTEGER },
  fault_id: { type: DataTypes.INTEGER },
}, { tableName: 'photos', updatedAt: false });

export default Photo;
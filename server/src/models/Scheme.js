import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Scheme = sequelize.define('Scheme', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  district_id: { type: DataTypes.INTEGER, allowNull: false },
  ward: { type: DataTypes.STRING(50) },
  gps_lat: { type: DataTypes.DECIMAL(9, 6) },
  gps_lng: { type: DataTypes.DECIMAL(9, 6) },
  hectares: { type: DataTypes.DECIMAL(10, 2) },
  farmer_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  plot_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  water_source: { type: DataTypes.STRING(100) },
  year_established: { type: DataTypes.INTEGER },
  status: {
    type: DataTypes.ENUM('Functional', 'Partially functional', 'Non-functional'),
    allowNull: false,
    defaultValue: 'Functional',
  },
}, { tableName: 'schemes' });

export default Scheme;
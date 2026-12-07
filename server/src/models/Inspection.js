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
  review_status:{type:DataTypes.STRING(20),allowNull:false,defaultValue:'Legacy'},
  scheduled_date:{type:DataTypes.DATEONLY},reviewed_by:{type:DataTypes.INTEGER},reviewed_at:{type:DataTypes.DATE},review_note:{type:DataTypes.TEXT},revision:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},reminded_on:{type:DataTypes.DATEONLY},
  notes: { type: DataTypes.TEXT },
}, { tableName: 'inspections' });

export default Inspection;
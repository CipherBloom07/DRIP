import sequelize from '../config/db.js';
import Role from './Role.js';
import User from './User.js';
import RefreshToken from './RefreshTokens.js';
import PasswordResetToken from './PasswordResetToken.js';
import Province from './Province.js';
import District from './District.js';
import UserProvince from './UserPronvince.js';
import Scheme from './Scheme.js';
import Equipment from './Equipment.js';
import EquipmentService from './EquipmentService.js';
import Inspection from './Inspection.js';
import InspectionItem from './InspectionItem.js';
import Fault from './Fault.js';
import FaultStatusLog from './FaultStatusLog.js';
import FaultPart from './FaultPart.js';
import MaintenanceTask from './MaintenanceTask.js';
import MaintenanceLog from './MaintenanceLog.js';
import Photo from './Photos.js';
import AuditLog from './AuditLog.js';
import Notification from './Notification.js';

// Associations
Role.hasMany(User, { foreignKey: 'role_id' });
User.belongsTo(Role, { foreignKey: 'role_id' });
User.belongsTo(Province, { foreignKey: 'province_id' });
User.belongsTo(District, { foreignKey: 'district_id' });

User.hasMany(RefreshToken, { foreignKey: 'user_id' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id' });
User.hasMany(PasswordResetToken, { foreignKey: 'user_id' });
PasswordResetToken.belongsTo(User, { foreignKey: 'user_id' });

Province.hasMany(District, { foreignKey: 'province_id' });
District.belongsTo(Province, { foreignKey: 'province_id' });

User.belongsToMany(Province, { through: UserProvince, foreignKey: 'user_id', otherKey: 'province_id' });
Province.belongsToMany(User, { through: UserProvince, foreignKey: 'province_id', otherKey: 'user_id' });

District.hasMany(Scheme, { foreignKey: 'district_id' });
Scheme.belongsTo(District, { foreignKey: 'district_id' });

Scheme.hasMany(Equipment, { foreignKey: 'scheme_id' });
Equipment.belongsTo(Scheme, { foreignKey: 'scheme_id' });

Equipment.hasMany(EquipmentService, { foreignKey: 'equipment_id' });
EquipmentService.belongsTo(Equipment, { foreignKey: 'equipment_id' });

Scheme.hasMany(Inspection, { foreignKey: 'scheme_id' });
Inspection.belongsTo(Scheme, { foreignKey: 'scheme_id' });
User.hasMany(Inspection, { foreignKey: 'officer_id' });
Inspection.belongsTo(User, { as: 'officer', foreignKey: 'officer_id' });
Inspection.hasMany(InspectionItem, { foreignKey: 'inspection_id' });
InspectionItem.belongsTo(Inspection, { foreignKey: 'inspection_id' });

Scheme.hasMany(Fault, { foreignKey: 'scheme_id' });
Fault.belongsTo(Scheme, { foreignKey: 'scheme_id' });
Equipment.hasMany(Fault, { foreignKey: 'equipment_id' });
Fault.belongsTo(Equipment, { foreignKey: 'equipment_id' });
User.hasMany(Fault, { as: 'reportedFaults', foreignKey: 'reported_by' });
Fault.belongsTo(User, { as: 'reporter', foreignKey: 'reported_by' });
User.hasMany(Fault, { as: 'assignedFaults', foreignKey: 'assigned_to' });
Fault.belongsTo(User, { as: 'technician', foreignKey: 'assigned_to' });
Fault.hasMany(FaultStatusLog, { foreignKey: 'fault_id' });
FaultStatusLog.belongsTo(Fault, { foreignKey: 'fault_id' });
FaultStatusLog.belongsTo(User, { foreignKey: 'user_id' });
Fault.hasMany(FaultPart, { foreignKey: 'fault_id' });
FaultPart.belongsTo(Fault, { foreignKey: 'fault_id' });

Equipment.hasMany(MaintenanceTask, { foreignKey: 'equipment_id' });
MaintenanceTask.belongsTo(Equipment, { foreignKey: 'equipment_id' });
User.hasMany(MaintenanceTask, { as: 'assignedTasks', foreignKey: 'assigned_to' });
MaintenanceTask.belongsTo(User, { as: 'assignee', foreignKey: 'assigned_to' });
MaintenanceTask.hasMany(MaintenanceLog, { foreignKey: 'task_id' });
MaintenanceLog.belongsTo(MaintenanceTask, { foreignKey: 'task_id' });

Inspection.hasMany(Photo, { foreignKey: 'inspection_id' });
Photo.belongsTo(Inspection, { foreignKey: 'inspection_id' });
Fault.hasMany(Photo, { foreignKey: 'fault_id' });
Photo.belongsTo(Fault, { foreignKey: 'fault_id' });
Photo.belongsTo(User, { as: 'uploader', foreignKey: 'uploaded_by' });

User.hasMany(AuditLog, { foreignKey: 'user_id' });
AuditLog.belongsTo(User, { foreignKey: 'user_id' });
User.hasMany(Notification, { foreignKey: 'user_id' });
Notification.belongsTo(User, { foreignKey: 'user_id' });

export {
  sequelize, Role, User, RefreshToken, PasswordResetToken, Province, District, UserProvince,
  Scheme, Equipment, EquipmentService, Inspection, InspectionItem,
  Fault, FaultStatusLog, FaultPart, MaintenanceTask, MaintenanceLog,
  Photo, AuditLog, Notification,
};
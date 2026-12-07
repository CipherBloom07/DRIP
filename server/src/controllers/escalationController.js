import {Op,QueryTypes} from 'sequelize';
import {Fault,Scheme,District,User,Role,UserProvince,Notification,sequelize} from '../models/index.js';
import {harareToday} from '../utils/maintenanceDates.js';
import {geographicPolicy,permitsDistrict} from '../utils/geographicPolicy.js';
import {escalationLevel} from '../utils/escalationPolicy.js';
import {logAction} from '../utils/audit.js';
export async function runFaultEscalations(today=harareToday()){
 const candidates=await Fault.findAll({attributes:['id'],where:{priority:'Critical',status:{[Op.in]:['Reported','Assigned','In progress','Resolved']},reported_date:{[Op.lt]:today}}});
 let count=0;
 for(const candidate of candidates)count+=await sequelize.transaction(async transaction=>{
  const fault=await Fault.findByPk(candidate.id,{transaction,lock:transaction.LOCK.UPDATE});
  if(!fault)return 0;
  const level=escalationLevel(fault,today);
  if(!level)return 0;
  const scheme=await Scheme.findByPk(fault.scheme_id,{transaction});
  const district=scheme&&await District.findByPk(scheme.district_id,{transaction});
  if(!district)return 0;
  const roles=level===1?['Officer','Manager','Admin','Technician']:['Manager','Admin'];
  const users=await User.findAll({where:{is_active:true},attributes:['id','province_id','district_id'],include:[{model:Role,where:{name:{[Op.in]:roles}},attributes:['name']}],transaction});
  const memberships=await UserProvince.findAll({where:{user_id:{[Op.in]:users.map(u=>u.id)}},transaction});
  let sent=0;
  for(const u of users){
   if(u.Role.name==='Technician'&&Number(fault.assigned_to)!==Number(u.id))continue;
   if(!permitsDistrict(geographicPolicy({role:u.Role.name,provinceId:u.province_id,districtId:u.district_id,provinceIds:memberships.filter(m=>Number(m.user_id)===Number(u.id)).map(m=>m.province_id)}),district))continue;
   const prior=await sequelize.query('SELECT id FROM fault_escalations WHERE fault_id=:fault AND user_id=:user AND level=:level',{replacements:{fault:fault.id,user:u.id,level},type:QueryTypes.SELECT,transaction});
   if(prior.length)continue;
   await Notification.create({user_id:u.id,type:'critical_fault',message:'Level '+level+' escalation: critical fault #'+fault.id+' at '+scheme.name+' remains '+fault.status+' (reported '+fault.reported_date+').'},{transaction});
   await sequelize.getQueryInterface().bulkInsert('fault_escalations',[{fault_id:fault.id,user_id:u.id,level,notified_at:new Date()}],{transaction});
   sent++;
  }
  if(sent)await logAction({entity:'Fault',entityId:fault.id,action:'escalate',after:{level,notifications:sent},transaction});
  return sent;
 });
 return count;
}

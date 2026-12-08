import {Op,QueryTypes} from 'sequelize';
import {Inspection,Scheme,District,User,Role,UserProvince,Notification,sequelize} from '../models/index.js';
import {geographicPolicy,permitsDistrict} from '../utils/geographicPolicy.js';
import {logAction} from '../utils/audit.js';
export async function runInspectionReviewReminders(){
 const candidates=await Inspection.findAll({attributes:['id'],where:{review_status:'Submitted'}});
 let count=0;
 for(const row of candidates)count+=await sequelize.transaction(async transaction=>{
  const inspection=await Inspection.findByPk(row.id,{transaction,lock:transaction.LOCK.UPDATE});
  if(!inspection||inspection.review_status!=='Submitted')return 0;
  const scheme=await Scheme.findByPk(inspection.scheme_id,{transaction});
  const district=scheme&&await District.findByPk(scheme.district_id,{transaction});
  if(!district)return 0;
  const users=await User.findAll({where:{is_active:true,id:{[Op.ne]:inspection.officer_id}},attributes:['id','province_id','district_id'],include:[{model:Role,where:{name:{[Op.in]:['Admin','Manager','Officer']}},attributes:['name']}],transaction});
  const memberships=await UserProvince.findAll({where:{user_id:{[Op.in]:users.map(u=>u.id)}},attributes:['user_id','province_id'],transaction});
  let sent=0;
  for(const u of users){
   const policy=geographicPolicy({role:u.Role.name,provinceId:u.province_id,districtId:u.district_id,provinceIds:memberships.filter(m=>Number(m.user_id)===Number(u.id)).map(m=>m.province_id)});
   if(!permitsDistrict(policy,district))continue;
   const replacements={inspection:inspection.id,user:u.id,revision:inspection.revision};
   const prior=await sequelize.query('SELECT id FROM inspection_review_reminders WHERE inspection_id=:inspection AND user_id=:user AND revision=:revision',{replacements,type:QueryTypes.SELECT,transaction});
   if(prior.length)continue;
   await Notification.create({user_id:u.id,type:'info',message:'Inspection #'+inspection.id+' at '+scheme.name+' awaits independent review.'},{transaction});
   await sequelize.getQueryInterface().bulkInsert('inspection_review_reminders',[{inspection_id:inspection.id,user_id:u.id,revision:inspection.revision,notified_at:new Date()}],{transaction});
   sent++;
  }
  if(sent)await logAction({entity:'Inspection',entityId:inspection.id,action:'notify_reviewers',after:{revision:inspection.revision,notifications:sent},transaction});
  return sent;
 });
 return count;
}

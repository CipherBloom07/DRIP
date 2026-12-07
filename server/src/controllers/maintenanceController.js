import {Op} from 'sequelize';
import { scopedWhere,assertEquipment,assertAssignee } from '../utils/geographicScope.js';
import {MaintenanceTask,MaintenanceLog,Equipment,EquipmentService,User,Role,Notification,sequelize} from '../models/index.js';
import {logAction} from '../utils/audit.js';
import {FREQUENCIES,validDateOnly,harareToday,nextMaintenanceDate} from '../utils/maintenanceDates.js';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const active=['Pending','Overdue'];
const id=v=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<1)throw fail('Invalid record ID');return n;};
const reason=v=>{if(typeof v!=='string'||v.trim().length<10||v.length>5000)throw fail('Provide a detailed note (10–5000 characters)');return v.trim();};
const statusFor=due=>due<harareToday()?'Overdue':'Pending';
async function assignedUser(value,transaction){
 if(value==null||value==='')return null;
 const n=id(value);
 if(!await User.findOne({where:{id:n,is_active:true},include:[{model:Role,where:{name:'Technician'}}],transaction}))throw fail('Select an active technician');
 return n;
}
async function lockTask(req,transaction){
 const task=await MaintenanceTask.findByPk(id(req.params.id),{transaction,lock:transaction.LOCK.UPDATE});
 if(!task)throw fail('Task not found',404);
 await assertEquipment(req.user,task.equipment_id,transaction);
 if(task.cancelled_at||!active.includes(task.status))throw fail('Task is no longer active',409);
 if(!Number.isInteger(req.body?.expectedRevision)||req.body.expectedRevision!==task.revision)throw fail('Task changed; refresh and retry',409);
 if(req.user.role==='Technician'&&Number(task.assigned_to)!==Number(req.user.id))throw fail('Task not assigned to you',403);
 return task;
}
async function notify(userId,type,message,transaction){
 if(userId)await Notification.create({user_id:userId,type,message},{transaction});
}
export async function listTasks(req,res){
 const {status,equipment_id,assigned_to,overdue}=req.query;
 const where={};
 if(status==='Cancelled')where.cancelled_at={[Op.ne]:null};
 else if(status){if(!['Pending','Overdue','Completed'].includes(status))throw fail('Invalid status');where.cancelled_at=null;if(status==='Completed')where.status='Completed';else{where.status={[Op.in]:active};where.due_date=status==='Overdue'?{[Op.lt]:harareToday()}:{[Op.gte]:harareToday()};}}
 if(equipment_id)where.equipment_id=id(equipment_id);
 if(assigned_to)where.assigned_to=id(assigned_to);
 if(req.user.role==='Technician')where.assigned_to=req.user.id;
 if(overdue==='true'){if(status&&status!=='Overdue')throw fail('Conflicting maintenance status filters');where.due_date={[Op.lt]:harareToday()};where.status={[Op.in]:active};where.cancelled_at=null;}
 const assets=await Equipment.findAll({attributes:['id'],where:await scopedWhere(req.user)});
 const tasks=await MaintenanceTask.findAll({where:{[Op.and]:[where,{equipment_id:{[Op.in]:assets.map(a=>a.id)}}]},include:[Equipment,{model:User,as:'assignee',attributes:['full_name']},MaintenanceLog],order:[['due_date','ASC'],['id','ASC']]});
 res.json(tasks.map(t=>({...t.toJSON(),status:t.cancelled_at?'Cancelled':active.includes(t.status)?statusFor(t.due_date):t.status})));
}
export async function createTask(req,res){
 const {equipment_id,assigned_to,title,frequency='Once',due_date}=req.body;
 if(typeof title!=='string'||!title.trim()||title.length>200||!FREQUENCIES.includes(frequency)||!validDateOnly(due_date))throw fail('Valid title, frequency and due date required');
 const task=await sequelize.transaction(async transaction=>{
  const asset=await assertEquipment(req.user,id(equipment_id),transaction);
  const assignee=await assignedUser(assigned_to,transaction);
  if(assignee)await assertAssignee(assignee,asset.scheme_id,['Technician'],transaction);
  const task=await MaintenanceTask.create({equipment_id:id(equipment_id),assigned_to:assignee,title:title.trim(),frequency,due_date,status:'Pending'},{transaction});
  await notify(assignee,'info','Maintenance assigned: '+task.title,transaction);
  await logAction({userId:req.user.id,entity:'MaintenanceTask',entityId:task.id,action:'create',after:task.toJSON(),ip:req.ip,transaction});
  return task;
 });
 res.status(201).json(task);
}
export async function completeTask(req,res){
 const notes=reason(req.body?.notes);
 const result=await sequelize.transaction(async transaction=>{
  const task=await lockTask(req,transaction);
  if(req.body.expectedDueDate!==task.due_date)throw fail('Schedule changed; refresh and retry',409);
  const today=harareToday(),next=nextMaintenanceDate(today,task.frequency);
  await MaintenanceLog.create({task_id:task.id,completed_date:today,scheduled_due_date:task.due_date,completed_by:req.user.id,next_due_date:next,notes},{transaction});
  await EquipmentService.create({equipment_id:task.equipment_id,service_date:today,description:'Maintenance #'+task.id+': '+notes,performed_by:req.user.fullName||req.user.username},{transaction});
  const before=task.toJSON();
  await task.update({status:next?'Pending':'Completed',...(next?{due_date:next}:{}),revision:task.revision+1},{transaction});
  await logAction({userId:req.user.id,entity:'MaintenanceTask',entityId:task.id,action:'complete',before,after:task.toJSON(),ip:req.ip,transaction});
  return task;
 });
 res.json(result);
}
export async function rescheduleTask(req,res){
 const note=reason(req.body?.reason);
 if(!validDateOnly(req.body?.due_date))throw fail('Valid due date required');
 const task=await sequelize.transaction(async transaction=>{
  const t=await lockTask(req,transaction),before=t.toJSON();
  const assignee=Object.hasOwn(req.body,'assigned_to')?await assignedUser(req.body.assigned_to,transaction):t.assigned_to;
  if(assignee){const asset=await assertEquipment(req.user,t.equipment_id,transaction);await assertAssignee(assignee,asset.scheme_id,['Technician'],transaction);}
  await t.update({due_date:req.body.due_date,assigned_to:assignee,status:'Pending',revision:t.revision+1},{transaction});
  await notify(assignee,'info','Maintenance rescheduled: '+t.title+' to '+t.due_date,transaction);
  if(before.assigned_to&&Number(before.assigned_to)!==Number(assignee))await notify(before.assigned_to,'info','Maintenance assignment changed: '+t.title,transaction);
  await logAction({userId:req.user.id,entity:'MaintenanceTask',entityId:t.id,action:'reschedule',before,after:{...t.toJSON(),reason:note},ip:req.ip,transaction});
  return t;
 });
 res.json(task);
}
export async function cancelTask(req,res){
 const note=reason(req.body?.reason);
 const task=await sequelize.transaction(async transaction=>{
  const t=await lockTask(req,transaction),before=t.toJSON();
  await t.update({cancelled_at:new Date(),cancelled_by:req.user.id,cancellation_reason:note,revision:t.revision+1},{transaction});
  await notify(t.assigned_to,'info','Maintenance cancelled: '+t.title,transaction);
  await logAction({userId:req.user.id,entity:'MaintenanceTask',entityId:t.id,action:'cancel',before,after:t.toJSON(),ip:req.ip,transaction});
  return t;
 });
 res.json(task);
}
export async function runOverdueCheck(today=harareToday()){
 const candidates=await MaintenanceTask.findAll({attributes:['id'],where:{status:'Pending',cancelled_at:null,due_date:{[Op.lt]:today}}});
 let changed=0;
 for(const candidate of candidates)changed+=await sequelize.transaction(async transaction=>{
  const task=await MaintenanceTask.findByPk(candidate.id,{transaction,lock:transaction.LOCK.UPDATE});
  if(!task||task.cancelled_at||task.status!=='Pending'||task.due_date>=today)return 0;
  await task.update({status:'Overdue'},{transaction});
  await notify(task.assigned_to,'overdue_maintenance','Overdue maintenance: '+task.title,transaction);
  await logAction({entity:'MaintenanceTask',entityId:task.id,action:'overdue',before:{status:'Pending'},after:{status:'Overdue'},transaction});
  return 1;
 });
 return changed;
}

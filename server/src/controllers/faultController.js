import { Op } from 'sequelize';
import { scopedWhere,assertScheme,assertAssignee } from '../utils/geographicScope.js';
import { Fault, FaultStatusLog, FaultPart, Scheme, Equipment, EquipmentService, User, Role, Notification, Photo, sequelize } from '../models/index.js';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { processImage, validateImageSignature, UPLOAD_DIR } from '../middleware/upload.js';
import { logAction } from '../utils/audit.js';

const VALID_TRANSITIONS = {
  'Reported': ['Assigned'],
  'Assigned': ['In progress'],
  'In progress': ['Resolved'],
  'Resolved': [],
  'Closed': [],
};

async function notify(userId, type, message, transaction) {
  await Notification.create({ user_id: userId, type, message }, { transaction });
}

export async function listFaults(req, res) {
  const { scheme_id, status, priority, assigned_to, from, to } = req.query;
  const where = {};
  if (scheme_id) where.scheme_id = scheme_id;
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (assigned_to) where.assigned_to = assigned_to;
  if (from || to) where.reported_date = { [Op.between]: [from || '1970-01-01', to || '2999-12-31'] };
  const faults = await Fault.findAll({
    where:await scopedWhere(req.user,where),
    include: [Scheme, Equipment, { model: User, as: 'reporter', attributes: ['full_name'] }, { model: User, as: 'technician', attributes: ['full_name'] }, FaultPart],
    order: [['created_at', 'DESC']],
  });
  res.json(faults);
}

export async function getFault(req, res) {
  const fault = await Fault.findByPk(req.params.id, {
    include: [Scheme, Equipment, { model: User, as: 'reporter', attributes: ['id', 'full_name'] }, { model: User, as: 'technician', attributes: ['id', 'full_name'] }, FaultPart, FaultStatusLog, Photo],
  });
  if (!fault) return res.status(404).json({ error: 'Fault not found' });
  await assertScheme(req.user,fault.scheme_id);
  res.json(fault);
}

export async function createFault(req, res) {
  const { scheme_id, equipment_id, priority, description } = req.body;
  if (!Number.isSafeInteger(Number(scheme_id)) || Number(scheme_id) < 1 || !['Low', 'Medium', 'High', 'Critical'].includes(priority) || typeof description !== 'string' || !description.trim() || description.length > 5000) return res.status(400).json({ error: 'Valid scheme, priority and description are required' });
  await assertScheme(req.user,scheme_id);
  if (!await Scheme.findByPk(scheme_id)) return res.status(400).json({ error: 'Scheme not found' });
  if (equipment_id && !await Equipment.findOne({ where: { id: equipment_id, scheme_id } })) return res.status(400).json({ error: 'Equipment does not belong to this scheme' });
  const fault = await Fault.create({
    scheme_id, equipment_id: equipment_id || null, reported_by: req.user.id,
    priority, description, reported_date: new Date(), status: 'Reported',
  });
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'create', after: req.body, ip: req.ip });
  // Notify managers/officers of critical/high faults
  if (priority === 'Critical' || priority === 'High') {
    const managers = await User.findAll({ include: [{ model: Role, where: { name: 'Manager' } }], attributes: ['id'] });
    for (const m of managers) await notify(m.id, 'critical_fault', `New ${priority} fault reported: ${description.slice(0, 60)}`);
  }
  res.status(201).json(fault);
}

export async function assignFault(req, res) {
  const { assigned_to } = req.body;
  const result = await sequelize.transaction(async transaction => {
  const fault = await Fault.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!fault) return { status: 404, body: { error: 'Fault not found' } };
  await assertScheme(req.user,fault.scheme_id,transaction);
  const from = fault.status;
  if (!['Reported', 'Assigned'].includes(from)) return { status: 409, body: { error: 'Fault cannot be assigned in its current status' } };
  const technician = await User.findOne({ where: { id: assigned_to || 0, is_active: true }, include: [{ model: Role, where: { name: 'Technician' } }] });
  if (!technician) return { status: 400, body: { error: 'Select an active technician' } };
  await assertAssignee(assigned_to,fault.scheme_id,['Technician'],transaction);
  await fault.update({ assigned_to, status: 'Assigned' }, { transaction });
  await FaultStatusLog.create({ fault_id: fault.id, user_id: req.user.id, from_status: from, to_status: 'Assigned' }, { transaction });
  await notify(assigned_to, 'fault_assigned', `You have been assigned a fault: ${fault.description.slice(0, 60)}`, transaction);
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'assign', ip: req.ip, transaction });
  return { status: 200, body: fault };
  });
  return res.status(result.status).json(result.body);
}

export async function updateFaultStatus(req, res) {
  const { status, comment } = req.body;
  const result = await sequelize.transaction(async transaction => {
  const fault = await Fault.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!fault) return { status: 404, body: { error: 'Fault not found' } };
  await assertScheme(req.user,fault.scheme_id,transaction);
  const from = fault.status;
  if (req.user.role === 'Technician' && fault.assigned_to !== req.user.id) return { status: 403, body: { error: 'Fault is not assigned to you' } };
  if (!VALID_TRANSITIONS[from]?.includes(status)) {
    return { status: 400, body: { error: `Invalid transition from ${from} to ${status}` } };
  }
  if (status === 'Closed' && fault.reported_by !== req.user.id && !['Admin', 'Manager', 'Officer'].includes(req.user.role)) {
    return { status: 403, body: { error: 'Only the reporter or a manager can close a fault' } };
  }
  if (status === 'Resolved' && (typeof comment !== 'string' || comment.trim().length < 10 || comment.length > 5000)) return {status:400,body:{error:'Provide repair findings (10–5000 characters)'}};
  const data = { status };
  if ((status === 'Resolved' || status === 'Closed') && !fault.resolved_date) data.resolved_date = new Date();
  await fault.update(data, { transaction });
  await FaultStatusLog.create({ fault_id: fault.id, user_id: req.user.id, from_status: from, to_status: status, comment }, { transaction });
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'status_change', before: { status: from }, after: { status }, ip: req.ip, transaction });
  return { status: 200, body: fault };
  });
  return res.status(result.status).json(result.body);
}

export async function addPart(req, res) {
  const { part_name, quantity, unit_cost } = req.body;
  if (typeof part_name !== 'string' || !part_name.trim() || part_name.length > 150 || !Number.isSafeInteger(Number(quantity)) || Number(quantity) < 1 || unit_cost == null || unit_cost === '' || !Number.isFinite(Number(unit_cost)) || Number(unit_cost) < 0) return res.status(400).json({ error: 'Valid part name, quantity and cost are required' });
  const result = await sequelize.transaction(async transaction => {
  const fault = await Fault.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!fault) return { status: 404, body: { error: 'Fault not found' } };
  await assertScheme(req.user,fault.scheme_id,transaction);
  if (req.user.role === 'Technician' && fault.assigned_to !== req.user.id) return { status: 403, body: { error: 'Fault is not assigned to you' } };
  if (['Closed','Resolved'].includes(fault.status)) return { status: 409, body: { error: 'Closed faults cannot be modified' } };
  const part = await FaultPart.create({ part_name: part_name.trim(), quantity, unit_cost, fault_id: req.params.id }, { transaction });
  const parts = await FaultPart.findAll({ where: { fault_id: req.params.id }, transaction });
  const total = parts.reduce((s, p) => s + parseFloat(p.unit_cost) * p.quantity, 0);
  await Fault.update({ total_cost: total }, { where: { id: req.params.id }, transaction });
  await logAction({ userId: req.user.id, entity: 'Fault', entityId: fault.id, action: 'add_part', after: { part_id: part.id, total_cost: total }, ip: req.ip, transaction });
  return { status: 201, body: part };
  });
  return res.status(result.status).json(result.body);
}

const reviewError=(message,status=400)=>Object.assign(new Error(message),{status});
const reviewers=['Admin','Manager','Officer'];
export async function verifyRepair(req,res){
 const {decision,comment,condition}=req.body||{};
 if(!reviewers.includes(req.user.role))throw reviewError('Reviewer permission required',403);
 if(!['accept','return'].includes(decision)||typeof comment!=='string'||comment.trim().length<10||comment.length>5000)throw reviewError('A decision and technical verification note are required');
 const result=await sequelize.transaction(async transaction=>{
  const fault=await Fault.findByPk(req.params.id,{transaction,lock:transaction.LOCK.UPDATE});
  if(!fault)throw reviewError('Fault not found',404);
  await assertScheme(req.user,fault.scheme_id,transaction);
  if(fault.status!=='Resolved')throw reviewError('Only resolved faults may be reviewed',409);
  const resolution=await FaultStatusLog.findOne({where:{fault_id:fault.id,to_status:'Resolved'},order:[['id','DESC']],transaction});
  if(!resolution)throw reviewError('Resolution record missing; contact administrator',409);
  if(Number(resolution.user_id)===Number(req.user.id))throw reviewError('A different officer must verify the repair',403);
  if(decision==='accept'){
   if(fault.equipment_id){
    if(!['Good','Fair','Poor'].includes(condition))throw reviewError('Confirm equipment condition');
    const asset=await Equipment.findByPk(fault.equipment_id,{transaction,lock:transaction.LOCK.UPDATE});
    if(!asset||Number(asset.scheme_id)!==Number(fault.scheme_id))throw reviewError('Equipment association requires reconciliation',409);
    const other=await Fault.count({where:{equipment_id:asset.id,id:{[Op.ne]:fault.id},status:{[Op.ne]:'Closed'}},transaction});
    if(other&&condition==='Good')throw reviewError('Other unclosed faults exist; cannot certify Good condition',409);
    const before=asset.condition;
    await asset.update({condition},{transaction});
    await EquipmentService.create({equipment_id:asset.id,service_date:new Date(),description:'Verified repair for fault #'+fault.id+': '+comment.trim(),performed_by:req.user.fullName||req.user.username},{transaction});
    await logAction({userId:req.user.id,entity:'Equipment',entityId:asset.id,action:'verified_repair',before:{condition:before},after:{condition,fault_id:fault.id},ip:req.ip,transaction});
   }
   await fault.update({status:'Closed'},{transaction});
  }else await fault.update({status:'In progress',resolved_date:null},{transaction});
  await FaultStatusLog.create({fault_id:fault.id,user_id:req.user.id,from_status:'Resolved',to_status:fault.status,comment:comment.trim()},{transaction});
  await logAction({userId:req.user.id,entity:'Fault',entityId:fault.id,action:'verify_repair',after:{decision,condition:condition||null,comment:comment.trim()},ip:req.ip,transaction});
  if(fault.assigned_to)await notify(fault.assigned_to,'info','Repair #'+fault.id+(decision==='accept'?' verified and closed':' returned for further work'),transaction);
  return fault;
 });
 res.json(result);
}
export async function uploadRepairEvidence(req,res){
 if(!req.files?.length||req.files.some(f=>!validateImageSignature(f.buffer)))throw reviewError('Select valid image evidence');
 const processed=[];
 try{
  const photos=await sequelize.transaction(async transaction=>{
   const fault=await Fault.findByPk(req.params.id,{transaction,lock:transaction.LOCK.UPDATE});
   if(!fault)throw reviewError('Fault not found',404);
  await assertScheme(req.user,fault.scheme_id,transaction);
   if(!reviewers.includes(req.user.role)&&Number(fault.assigned_to)!==Number(req.user.id))throw reviewError('Fault not assigned to you',403);
   if(!['Assigned','In progress','Resolved'].includes(fault.status))throw reviewError('Evidence cannot be added in this status',409);
   const rows=[];
   for(const file of req.files){const img=await processImage(file.buffer);processed.push(img.filename);rows.push(await Photo.create({fault_id:fault.id,uploaded_by:req.user.id,file_path:img.filename,mime_type:'image/jpeg',file_size:img.size,original_name:file.originalname.slice(0,255)},{transaction}));}
   await logAction({userId:req.user.id,entity:'Fault',entityId:fault.id,action:'upload_repair_evidence',after:{photoIds:rows.map(r=>r.id)},ip:req.ip,transaction});
   return rows;
  });
  res.status(201).json({photos:photos.map(p=>({id:p.id,original_name:p.original_name}))});
 }catch(e){await Promise.allSettled(processed.map(name=>unlink(path.join(UPLOAD_DIR,name))));throw e;}
}
export async function getRepairEvidence(req,res){
 const fault=await Fault.findByPk(req.params.id);
 if(!fault)throw reviewError('Fault not found',404);
 await assertScheme(req.user,fault.scheme_id);
 if(!reviewers.includes(req.user.role)&&Number(fault.assigned_to)!==Number(req.user.id)&&Number(fault.reported_by)!==Number(req.user.id))throw reviewError('Evidence access denied',403);
 const photo=await Photo.findOne({where:{id:req.params.photoId,fault_id:fault.id}});
 if(!photo||!/^([a-f0-9]{32})\.jpg$/.test(photo.file_path))throw reviewError('Photo not found',404);
 res.set('Cache-Control','private, no-store').sendFile(photo.file_path,{root:UPLOAD_DIR});
}

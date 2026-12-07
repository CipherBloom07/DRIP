import { Op } from 'sequelize';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import {
  District, Inspection, InspectionItem, Photo, Province, Scheme, User, Fault, FaultStatusLog, Equipment, Role, Notification, sequelize,
} from '../models/index.js';
import { logAction } from '../utils/audit.js';
import { processImage, UPLOAD_DIR, validateImageSignature } from '../middleware/upload.js';

const CONDITIONS = ['Good', 'Fair', 'Poor'];
const CONDITION_ORDER = { Good: 0, Fair: 1, Poor: 2 };
const MAX_ITEMS = 50;

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function positiveInteger(value, label) {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw requestError(`${label} must be a positive whole number`);
  }
  return parsed;
}

function validDate(value, label, { required = false, noFuture = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw requestError(`${label} is required`);
    return null;
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw requestError(`${label} must be a valid date in YYYY-MM-DD format`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw requestError(`${label} must be a valid date in YYYY-MM-DD format`);
  }
  if (noFuture && value > new Date().toISOString().slice(0, 10)) {
    throw requestError(`${label} cannot be in the future`);
  }
  return value;
}

function readInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw requestError('A JSON object is required');
  }
  const allowed = new Set(['schemeId', 'scheme_id', 'inspectionDate', 'inspection_date', 'notes', 'items']);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) throw requestError(`Field "${key}" is not editable`);
  }
  if (Object.hasOwn(body, 'schemeId') && Object.hasOwn(body, 'scheme_id')) {
    throw requestError('Provide only one scheme ID');
  }
  if (Object.hasOwn(body, 'inspectionDate') && Object.hasOwn(body, 'inspection_date')) {
    throw requestError('Provide only one inspection date');
  }

  const schemeId = positiveInteger(body.schemeId ?? body.scheme_id, 'Scheme');
  const inspectionDate = validDate(body.inspectionDate ?? body.inspection_date, 'Inspection date', {
    required: true,
    noFuture: true,
  });
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > MAX_ITEMS) {
    throw requestError(`At least one and no more than ${MAX_ITEMS} checklist items are required`);
  }
  if (body.notes !== undefined && body.notes !== null && typeof body.notes !== 'string') {
    throw requestError('Notes must be text');
  }
  const notes = body.notes == null ? null : body.notes.trim();
  if (notes && notes.length > 5000) throw requestError('Notes must be at most 5000 characters');

  const items = body.items.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw requestError(`Checklist item ${index + 1} must be an object`);
    }
    const itemAllowed = new Set(['itemName', 'item_name', 'condition', 'notes']);
    for (const key of Object.keys(item)) {
      if (!itemAllowed.has(key)) throw requestError(`Field "${key}" is not editable on checklist items`);
    }
    if (Object.hasOwn(item, 'itemName') && Object.hasOwn(item, 'item_name')) {
      throw requestError(`Provide only one name for checklist item ${index + 1}`);
    }
    const itemName = item.itemName ?? item.item_name;
    if (typeof itemName !== 'string' || itemName.trim().length < 2 || itemName.trim().length > 150) {
      throw requestError(`Checklist item ${index + 1} name must be between 2 and 150 characters`);
    }
    if (!CONDITIONS.includes(item.condition)) {
      throw requestError(`Checklist item ${index + 1} condition must be Good, Fair, or Poor`);
    }
    if (item.notes !== undefined && item.notes !== null && typeof item.notes !== 'string') {
      throw requestError(`Checklist item ${index + 1} notes must be text`);
    }
    const itemNotes = item.notes == null ? null : item.notes.trim();
    if (itemNotes && itemNotes.length > 2000) {
      throw requestError(`Checklist item ${index + 1} notes must be at most 2000 characters`);
    }
    return { item_name: itemName.trim(), condition: item.condition, notes: itemNotes || null };
  });
  const overallCondition = items.reduce((worst, item) => (
    CONDITION_ORDER[item.condition] > CONDITION_ORDER[worst] ? item.condition : worst
  ), 'Good');
  return { schemeId, inspectionDate, notes: notes || null, items, overallCondition };
}

function inspectionIncludes({ includePhotos = false } = {}) {
  return [
    {
      model: Scheme,
      attributes: ['id', 'name', 'district_id'],
      include: [{
        model: District,
        attributes: ['id', 'name', 'province_id'],
        include: [{ model: Province, attributes: ['id', 'name'] }],
      }],
    },
    { model: User, as: 'officer', attributes: ['id', 'full_name'] },
    { model: InspectionItem, attributes: ['id', 'item_name', 'condition', 'notes'] },
    ...(includePhotos ? [{
      model: Photo,
      attributes: ['id', 'file_path', 'mime_type', 'file_size', 'original_name'],
    }] : []),
  ];
}

function publicInspection(inspection) {
  const scheme = inspection.Scheme;
  const district = scheme?.District;
  const province = district?.Province;
  return {
    id: inspection.id,
    schemeId: inspection.scheme_id,
    scheme: scheme ? {
      id: scheme.id,
      name: scheme.name,
      district: district ? {
        id: district.id,
        name: district.name,
        province: province ? { id: province.id, name: province.name } : null,
      } : null,
    } : null,
    officer: inspection.officer ? {
      id: inspection.officer.id,
      fullName: inspection.officer.full_name,
    } : null,
    inspectionDate: inspection.inspection_date,
    overallCondition: inspection.overall_condition,
    notes: inspection.notes,
    items: (inspection.InspectionItems || []).map(item => ({
      id: item.id,
      itemName: item.item_name,
      condition: item.condition,
      notes: item.notes,
    })),
    photos: (inspection.Photos || []).map(photo => ({
      id: photo.id,
      filePath: photo.file_path,
      url: `/uploads/${encodeURIComponent(photo.file_path)}`,
      mimeType: photo.mime_type,
      fileSize: photo.file_size,
      originalName: photo.original_name,
    })),
    createdAt: inspection.createdAt,
  };
}

function queryValue(value, label) {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string') throw requestError(`${label} must be a single value`);
  return value;
}

function pageParameter(value, label, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw requestError(`${label} must be between 1 and ${maximum}`);
  }
  return parsed;
}

export async function listInspections(req, res) {
  const schemeIdValue = queryValue(req.query.schemeId ?? req.query.scheme_id, 'Scheme ID');
  const schemeId = schemeIdValue === undefined ? undefined : positiveInteger(schemeIdValue, 'Scheme');
  const condition = queryValue(req.query.overallCondition, 'Overall condition');
  if (condition && !CONDITIONS.includes(condition)) throw requestError('Unknown overall condition');
  const fromDate = validDate(queryValue(req.query.fromDate, 'Start date'), 'Start date');
  const toDate = validDate(queryValue(req.query.toDate, 'End date'), 'End date');
  if (fromDate && toDate && fromDate > toDate) throw requestError('Start date must not be after end date');
  const page = pageParameter(req.query.page, 'Page', 1, 100000);
  const pageSize = pageParameter(req.query.pageSize, 'Page size', 25, 100);
  const where = {};
  if (schemeId !== undefined) where.scheme_id = schemeId;
  if (condition) where.overall_condition = condition;
  if (fromDate || toDate) {
    where.inspection_date = {
      ...(fromDate ? { [Op.gte]: fromDate } : {}),
      ...(toDate ? { [Op.lte]: toDate } : {}),
    };
  }

  const result = await Inspection.findAndCountAll({
    where,
    include: inspectionIncludes(),
    order: [['inspection_date', 'DESC'], ['id', 'DESC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
    distinct: true,
  });
  return res.json({
    inspections: result.rows.map(publicInspection),
    pagination: {
      page,
      pageSize,
      totalItems: result.count,
      totalPages: Math.ceil(result.count / pageSize),
    },
  });
}

export async function getInspection(req, res) {
  const id = positiveInteger(req.params.id, 'Inspection ID');
  const inspection = await Inspection.findByPk(id, { include: inspectionIncludes({ includePhotos: true }) });
  if (!inspection) throw requestError('Inspection not found', 404);
  const faults=await Fault.findAll({where:{inspection_item_id:{[Op.in]:inspection.InspectionItems.map(i=>i.id)}},attributes:['id','inspection_item_id','status','priority','equipment_id']});
  return res.json({ inspection: {...publicInspection(inspection),linkedFaults:faults} });
}

export async function createInspection(req, res) {
  const input = readInput(req.body);
  const inspection = await sequelize.transaction(async transaction => {
    if (!(await Scheme.findByPk(input.schemeId, { transaction }))) {
      throw requestError('The selected scheme does not exist');
    }
    const created = await Inspection.create({
      scheme_id: input.schemeId,
      officer_id: req.user.id,
      inspection_date: input.inspectionDate,
      notes: input.notes,
      overall_condition: input.overallCondition,
    }, { transaction });
    await InspectionItem.bulkCreate(input.items.map(item => ({
      ...item,
      inspection_id: created.id,
    })), { transaction });
    await logAction({
      userId: req.user.id,
      entity: 'Inspection',
      entityId: created.id,
      action: 'create',
      after: {
        scheme_id: input.schemeId,
        inspection_date: input.inspectionDate,
        overall_condition: input.overallCondition,
        notes: input.notes,
        items: input.items,
      },
      ip: req.ip,
      transaction,
    });
    return Inspection.findByPk(created.id, {
      include: inspectionIncludes(),
      transaction,
    });
  });
  return res.status(201).json({ inspection: publicInspection(inspection) });
}

export async function uploadPhotos(req, res) {
  const id = positiveInteger(req.params.id, 'Inspection ID');
  if (!Array.isArray(req.files) || req.files.length === 0) {
    throw requestError('Select at least one image to upload');
  }
  const inspection = await Inspection.findByPk(id);
  if (!inspection) throw requestError('Inspection not found', 404);
  if (req.files.some(file => !validateImageSignature(file.buffer))) {
    throw requestError('One or more uploaded files are not valid images');
  }

  const processedFiles = [];
  try {
    for (const file of req.files) processedFiles.push(await processImage(file.buffer));
    const photos = await sequelize.transaction(async transaction => {
      const records = await Photo.bulkCreate(processedFiles.map((processed, index) => ({
        file_path: processed.filename,
        mime_type: 'image/jpeg',
        file_size: processed.size,
        original_name: req.files[index].originalname.slice(0, 255),
        uploaded_by: req.user.id,
        inspection_id: inspection.id,
      })), { transaction });
      await logAction({
        userId: req.user.id,
        entity: 'Inspection',
        entityId: inspection.id,
        action: 'upload_photos',
        after: { photoIds: records.map(photo => photo.id) },
        ip: req.ip,
        transaction,
      });
      return records;
    });
    return res.status(201).json({
      photos: photos.map(photo => ({
        id: photo.id,
        filePath: photo.file_path,
        url: `/uploads/${encodeURIComponent(photo.file_path)}`,
        mimeType: photo.mime_type,
        fileSize: photo.file_size,
        originalName: photo.original_name,
      })),
    });
  } catch (error) {
    const cleanupErrors = [];
    for (const file of processedFiles) {
      try {
        await unlink(path.join(UPLOAD_DIR, file.filename));
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') cleanupErrors.push(cleanupError);
      }
    }
    if (cleanupErrors.length) {
      throw new AggregateError([error, ...cleanupErrors], 'Inspection photo upload failed and file cleanup was incomplete');
    }
    throw error;
  }
}

export async function generateInspectionFaults(req,res){
 const id=positiveInteger(req.params.id,'Inspection ID');
 const selections=req.body?.items;
 if(!Array.isArray(selections)||!selections.length||selections.length>50)throw requestError('Select one or more failed checklist items');
 const requested=new Map();
 for(const x of selections){
  const itemId=positiveInteger(x?.itemId,'Checklist item');
  if(requested.has(itemId))throw requestError('Duplicate checklist item');
  if(!['Low','Medium','High','Critical'].includes(x.priority))throw requestError('Select fault priority');
  requested.set(itemId,{priority:x.priority,equipmentId:x.equipmentId==null||x.equipmentId===''?null:positiveInteger(x.equipmentId,'Equipment')});
 }
 const result=await sequelize.transaction(async transaction=>{
  const inspection=await Inspection.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE});
  if(!inspection)throw requestError('Inspection not found',404);
  if(!['Admin','Manager','Officer'].includes(req.user.role)&&inspection.officer_id!==req.user.id)throw requestError('Only the inspecting officer or a manager can report these findings',403);
  const items=await InspectionItem.findAll({where:{inspection_id:id,id:{[Op.in]:[...requested.keys()]}},transaction});
  if(items.length!==requested.size||items.some(i=>i.condition!=='Poor'))throw requestError('Only Poor findings from this inspection may generate faults');
  const created=[],existing=[];
  for(const item of items){
   const selection=requested.get(item.id);
   const prior=await Fault.findOne({where:{inspection_item_id:item.id},transaction});
   if(prior){existing.push(prior.id);continue;}
   if(selection.equipmentId&&!await Equipment.findOne({where:{id:selection.equipmentId,scheme_id:inspection.scheme_id},transaction}))throw requestError('Selected equipment does not belong to the inspected scheme');
   const description=['Inspection #'+id+': '+item.item_name+' (Poor)',item.notes].filter(Boolean).join(' — ');
   const fault=await Fault.create({scheme_id:inspection.scheme_id,equipment_id:selection.equipmentId,inspection_item_id:item.id,reported_by:req.user.id,priority:selection.priority,description,reported_date:new Date(),status:'Reported'},{transaction});
   await FaultStatusLog.create({fault_id:fault.id,user_id:req.user.id,to_status:'Reported',comment:'Generated from inspection finding'},{transaction});
   await logAction({userId:req.user.id,entity:'Fault',entityId:fault.id,action:'create_from_inspection',after:{inspection_id:id,inspection_item_id:item.id},ip:req.ip,transaction});
   if(['High','Critical'].includes(selection.priority)){
    const managers=await User.findAll({where:{is_active:true},include:[{model:Role,where:{name:'Admin'}}],attributes:['id'],transaction});
    for(const m of managers)await Notification.create({user_id:m.id,type:'critical_fault',message:'Inspection #'+id+' generated '+selection.priority+' fault #'+fault.id},{transaction});
   }
   created.push(fault.id);
  }
  return {created,existing};
 });
 res.status(result.created.length?201:200).json(result);
}

import { Op } from 'sequelize';
import { intersectScope } from '../utils/geographicScope.js';
import { geographicPolicy } from '../utils/geographicPolicy.js';
import { Scheme, Fault, MaintenanceTask, MaintenanceLog, District, Province, Equipment, Inspection, sequelize } from '../models/index.js';
import { summarizeAreas } from '../utils/schemeMeasurements.js';
import { activityPeriod,summarizeActivity } from '../utils/dashboardActivity.js';
import { summarizeDashboard } from '../utils/dashboardMetrics.js';

function parseId(value) {
  if(value===undefined || value==='')return undefined;
  if(typeof value!=='string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value)<1)throw Object.assign(new Error('Invalid geographic filter'),{status:400});
  return Number(value);
}
function filters(req) {
  const provinceId=parseId(req.query.provinceId),districtId=parseId(req.query.districtId);
  return {where:districtId?{district_id:districtId}:{},include:[{model:District,required:true,attributes:['id','name','province_id'],where:intersectScope(req.user,provinceId?{province_id:provinceId}:{}),include:[{model:Province,attributes:['id','name']}]}]};
}
function localToday() {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=t=>parts.find(p=>p.type===t).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
export async function getStats(req,res){
  const filter=filters(req);
  const result=await sequelize.transaction({isolationLevel:'REPEATABLE READ'},async transaction=>{
    const schemes=await Scheme.findAll({...filter,attributes:['id','status','hectares','equipped_ha','functional_ha','measurement_source','measured_on'],transaction});
    const ids=schemes.map(s=>s.id);
    const where={scheme_id:{[Op.in]:ids}};
    const equipment=await Equipment.findAll({where,attributes:['id','condition'],transaction});
    const faults=await Fault.findAll({where,attributes:['scheme_id','priority','status','reported_date','resolved_date','total_cost'],transaction});
    const inspections=await Inspection.findAll({where:{...where,review_status:{[Op.in]:['Approved','Legacy']}},attributes:['scheme_id'],transaction});
    const tasks=await MaintenanceTask.findAll({where:{equipment_id:{[Op.in]:equipment.map(e=>e.id)}},attributes:['status','due_date','cancelled_at'],transaction});
    return {...summarizeDashboard({schemes,equipment,faults,inspections,tasks,today:localToday()}),...summarizeAreas(schemes)};
  });
  res.set('Cache-Control','no-store').json({...result,asOf:new Date().toISOString()});
}
export async function getMapData(req,res){
  const filter=filters(req);
  const schemes=await Scheme.findAll({...filter,where:{...filter.where,gps_lat:{[Op.ne]:null},gps_lng:{[Op.ne]:null}},attributes:['id','name','gps_lat','gps_lng','status','hectares','farmer_count','water_source','year_established']});
  res.set('Cache-Control','no-store').json(schemes.filter(s=>Math.abs(Number(s.gps_lat))<=90&&Math.abs(Number(s.gps_lng))<=180).map(s=>({id:s.id,name:s.name,gpsLat:s.gps_lat,gpsLng:s.gps_lng,status:s.status,hectares:s.hectares,farmerCount:s.farmer_count,waterSource:s.water_source,yearEstablished:s.year_established,District:s.District})));
}

export async function getHistoricalBaseline(req,res) {
  const scope=geographicPolicy(req.user);
  if(!scope.national)return res.status(403).json({error:'Historical baseline requires national access until geographical reconciliation is complete'});
  const { historicalSummary } = await import('../utils/historicalMetrics.js');
  const { QueryTypes } = await import('sequelize');
  const { province, year } = req.query;
  if ((province!==undefined && (typeof province!=='string'||province.length>100)) || (year!==undefined && (typeof year!=='string'||!/^\d{4}$/.test(year)))) return res.status(400).json({error:'Invalid historical filter'});
  res.set('Cache-Control','no-store');
  if (!await sequelize.getQueryInterface().tableExists('drip_operational_baselines')) return res.json({imported:false});
  const rows=await sequelize.query('SELECT province, locality, survey_date, payload FROM drip_operational_baselines',{type:QueryTypes.SELECT});
  const normalized=rows.map(r=>({...r,survey_date:r.survey_date instanceof Date?r.survey_date.toISOString().slice(0,10):r.survey_date}));
  const filtered=normalized.filter(r=>(!province||r.province===province)&&(!year||String(r.survey_date||'').slice(0,4)===year));
  return res.json({imported:true,source:'IRRIGATION DATA.xlsx',availableProvinces:[...new Set(normalized.map(r=>r.province))].sort(),availableYears:[...new Set(normalized.map(r=>String(r.survey_date||'').slice(0,4)).filter(Boolean))].sort(),...historicalSummary(filtered)});
}

export async function getActivity(req,res){
 const period=activityPeriod(req.query),filter=filters(req),range={[Op.between]:[period.from,period.to]};
 const result=await sequelize.transaction({isolationLevel:'REPEATABLE READ'},async transaction=>{
  const schemes=await Scheme.findAll({...filter,attributes:['id'],transaction});
  const where={scheme_id:{[Op.in]:schemes.map(s=>s.id)}};
  const faults=await Fault.findAll({where:{...where,[Op.or]:[{reported_date:range},{resolved_date:range}]},attributes:['status','reported_date','resolved_date'],transaction});
  const inspections=await Inspection.findAll({where:{...where,inspection_date:range,review_status:{[Op.in]:['Approved','Legacy']}},attributes:['scheme_id','inspection_date','review_status'],transaction});
  const equipment=await Equipment.findAll({where,attributes:['id'],transaction});
  const tasks=await MaintenanceTask.findAll({where:{equipment_id:{[Op.in]:equipment.map(e=>e.id)}},attributes:['id'],transaction});
  const logs=await MaintenanceLog.findAll({where:{task_id:{[Op.in]:tasks.map(t=>t.id)},completed_date:range},attributes:['completed_date','scheduled_due_date'],transaction});
  return summarizeActivity({period,schemes,faults,inspections,logs});
 });
 res.set('Cache-Control','no-store').json({...result,asOf:new Date().toISOString()});
}

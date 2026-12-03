import { Op } from 'sequelize';
import { Scheme, Fault, MaintenanceTask, District, Province, Equipment, Inspection, sequelize } from '../models/index.js';
import { summarizeDashboard } from '../utils/dashboardMetrics.js';

function parseId(value) {
  if(value===undefined || value==='')return undefined;
  if(typeof value!=='string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value)<1)throw Object.assign(new Error('Invalid geographic filter'),{status:400});
  return Number(value);
}
function filters(req) {
  const provinceId=parseId(req.query.provinceId),districtId=parseId(req.query.districtId);
  return {where:districtId?{district_id:districtId}:{},include:[{model:District,required:true,attributes:['id','name','province_id'],...(provinceId?{where:{province_id:provinceId}}:{}),include:[{model:Province,attributes:['id','name']}]}]};
}
function localToday() {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const get=t=>parts.find(p=>p.type===t).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
export async function getStats(req,res){
  const filter=filters(req);
  const result=await sequelize.transaction({isolationLevel:'REPEATABLE READ'},async transaction=>{
    const schemes=await Scheme.findAll({...filter,attributes:['id','status','hectares'],transaction});
    const ids=schemes.map(s=>s.id);
    const where={scheme_id:{[Op.in]:ids}};
    const equipment=await Equipment.findAll({where,attributes:['id','condition'],transaction});
    const faults=await Fault.findAll({where,attributes:['scheme_id','priority','status','reported_date','resolved_date','total_cost'],transaction});
    const inspections=await Inspection.findAll({where,attributes:['scheme_id'],transaction});
    const tasks=await MaintenanceTask.findAll({where:{equipment_id:{[Op.in]:equipment.map(e=>e.id)}},attributes:['status','due_date'],transaction});
    return summarizeDashboard({schemes,equipment,faults,inspections,tasks,today:localToday()});
  });
  res.set('Cache-Control','no-store').json({...result,asOf:new Date().toISOString()});
}
export async function getMapData(req,res){
  const filter=filters(req);
  const schemes=await Scheme.findAll({...filter,where:{...filter.where,gps_lat:{[Op.ne]:null},gps_lng:{[Op.ne]:null}},attributes:['id','name','gps_lat','gps_lng','status','hectares','farmer_count','water_source','year_established']});
  res.set('Cache-Control','no-store').json(schemes.filter(s=>Math.abs(Number(s.gps_lat))<=90&&Math.abs(Number(s.gps_lng))<=180).map(s=>({id:s.id,name:s.name,gpsLat:s.gps_lat,gpsLng:s.gps_lng,status:s.status,hectares:s.hectares,farmerCount:s.farmer_count,waterSource:s.water_source,yearEstablished:s.year_established,District:s.District})));
}

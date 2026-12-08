import {QueryTypes} from 'sequelize';
import {sequelize,User,Role,Province,District,Notification} from '../models/index.js';
import {completedPeriod,frequencies} from '../utils/reportPeriods.js';
import {harareToday} from '../utils/maintenanceDates.js';
import {logAction} from '../utils/audit.js';
import {monthlyStatus,faultRepairReport,equipmentConditionReport,maintenanceReport,inspectionReport,consolidatedPerformance,sendReport} from './reportController.js';
const handlers={'monthly-status':monthlyStatus,'fault-repair':faultRepairReport,'equipment-condition':equipmentConditionReport,'maintenance-completions':maintenanceReport,'approved-inspections':inspectionReport,'consolidated-performance':consolidatedPerformance};
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const select=(sql,replacements={},transaction)=>sequelize.query(sql,{replacements,transaction,type:QueryTypes.SELECT});
const id=v=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<1)throw fail('Invalid ID');return n;};
export async function listSchedules(req,res){
 const schedules=await select('SELECT * FROM report_schedules WHERE owner_id=:owner ORDER BY id DESC',{owner:req.user.id});
 const runs=await select('SELECT r.id,r.schedule_id,r.period_start,r.period_end,r.generated_at,s.report_type FROM report_runs r JOIN report_schedules s ON s.id=r.schedule_id WHERE s.owner_id=:owner ORDER BY r.id DESC LIMIT 100',{owner:req.user.id});
 res.set('Cache-Control','no-store').json({schedules,runs});
}
export async function createSchedule(req,res){
 const {reportType,frequency,provinceId,districtId}=req.body||{};
 if(!Object.hasOwn(handlers,reportType)||!frequencies.includes(frequency))throw fail('Select valid report and frequency');
 const p=provinceId==null||provinceId===''?null:id(provinceId),d=districtId==null||districtId===''?null:id(districtId);
 if(p&&!await Province.findByPk(p))throw fail('Province not found');
 if(d){const district=await District.findByPk(d);if(!district||Number(district.province_id)!==p)throw fail('District must belong to selected province');}
 await sequelize.transaction(async transaction=>{
 await User.findByPk(req.user.id,{transaction,lock:transaction.LOCK.UPDATE});
 const rows=await select('SELECT * FROM report_schedules WHERE owner_id=:owner AND report_type=:type AND frequency=:frequency',{owner:req.user.id,type:reportType,frequency},transaction);
 if(rows.some(r=>r.enabled&&Number(r.province_id||0)===Number(p||0)&&Number(r.district_id||0)===Number(d||0)))throw fail('Equivalent schedule already enabled',409);
 await sequelize.getQueryInterface().bulkInsert('report_schedules',[{owner_id:req.user.id,report_type:reportType,frequency,province_id:p,district_id:d,enabled:true,created_at:new Date()}],{transaction});
 await logAction({userId:req.user.id,entity:'ReportSchedule',action:'create',after:{reportType,frequency,provinceId:p,districtId:d},transaction});
 });
 res.status(201).json({created:true});
}
export async function disableSchedule(req,res){
 const schedule=id(req.params.id);
 await sequelize.transaction(async transaction=>{
 const [s]=await select('SELECT * FROM report_schedules WHERE id=:id AND owner_id=:owner FOR UPDATE',{id:schedule,owner:req.user.id},transaction);
 if(!s)throw fail('Schedule not found',404);
 await sequelize.getQueryInterface().bulkUpdate('report_schedules',{enabled:false},{id:schedule},{transaction});
 await logAction({userId:req.user.id,entity:'ReportSchedule',entityId:schedule,action:'disable',transaction});
 });
 res.json({disabled:true});
}
export async function getArchivedReport(req,res){
 const [r]=await select('SELECT r.payload FROM report_runs r JOIN report_schedules s ON s.id=r.schedule_id WHERE r.id=:id AND s.owner_id=:owner',{id:id(req.params.id),owner:req.user.id});
 if(!r)throw fail('Archived report not found',404);
 const p=typeof r.payload==='string'?JSON.parse(r.payload):r.payload;
 res.set('Cache-Control','private, no-store');
 return sendReport(res,req,p.title,p.headers,p.rows,p.summary);
}
export async function runScheduledReports(today=harareToday()){
 const schedules=await select('SELECT id FROM report_schedules WHERE enabled=:enabled',{enabled:true});
 let generated=0;
 for(const row of schedules){
 try{
 generated+=await sequelize.transaction({isolationLevel:'REPEATABLE READ'},async transaction=>{
 const [s]=await select('SELECT * FROM report_schedules WHERE id=:id FOR UPDATE',{id:row.id},transaction);
 if(!s?.enabled||!Object.hasOwn(handlers,s.report_type))return 0;
 const owner=await User.findByPk(s.owner_id,{transaction,include:[Role]});
 if(!owner?.is_active||owner.Role?.name!=='Admin')return 0;
 const period=completedPeriod(today,s.frequency);
 const prior=await select('SELECT id FROM report_runs WHERE schedule_id=:id AND period_start=:start AND period_end=:end',{id:s.id,...period},transaction);
 if(prior.length)return 0;
 let payload;
 const req={user:{id:owner.id,role:'Admin'},query:{...period,format:'json',provinceId:s.province_id==null?undefined:String(s.province_id),districtId:s.district_id==null?undefined:String(s.district_id)},reportTransaction:transaction};
 await handlers[s.report_type](req,{json:p=>{payload=p;}});
 if(!payload||!Array.isArray(payload.rows))throw fail('Report generation failed');
 const snapshot=['monthly-status','equipment-condition'].includes(s.report_type);
 payload.title+=snapshot?' - captured '+today:'';
 payload.summary=[...(payload.summary||[['Metric','Value']]),['Generated on',today],['Period start',period.start],['Period end',period.end],['Basis',snapshot?'Current snapshot, not historical reconstruction':s.report_type==='consolidated-performance'?'Current snapshot plus period activity':'Period records as known at generation']];
 await sequelize.getQueryInterface().bulkInsert('report_runs',[{schedule_id:s.id,period_start:period.start,period_end:period.end,generated_at:new Date(),payload:JSON.stringify(payload)}],{transaction});
 await Notification.create({user_id:owner.id,type:'info',message:'Scheduled report ready: '+payload.title+'. Open Department Reports > Scheduled reports.'},{transaction});
 await logAction({entity:'ReportSchedule',entityId:s.id,action:'generate',after:period,transaction});
 return 1;
 });
 }catch(e){console.error('Scheduled report '+row.id+' failed:',e.message);}
 }
 return generated;
}

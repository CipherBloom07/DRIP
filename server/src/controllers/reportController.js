import { summarizeDashboard } from '../utils/dashboardMetrics.js';
import { managementReport } from '../utils/managementReport.js';
import { harareToday } from '../utils/maintenanceDates.js';
import { activityPeriod } from '../utils/dashboardActivity.js';
import { Op } from 'sequelize';
import { intersectScope } from '../utils/geographicScope.js';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Scheme, Fault, Equipment, District, Province, FaultPart, MaintenanceLog, MaintenanceTask, Inspection, sequelize } from '../models/index.js';

function geography(query,user){
 const where={};for(const [key,column] of [['provinceId','province_id'],['districtId','id']])if(query[key]!==undefined&&query[key]!==''){const n=Number(query[key]);if(!Number.isSafeInteger(n)||n<1)throw Object.assign(new Error('Invalid geographic filter'),{status:400});where[column]=n;}
 return {model:District,required:true,where:intersectScope(user,where),include:[Province]};
}
function schemeScope(query,user){return {model:Scheme,required:true,include:[geography(query,user)]};}
function monthRange(query) {
  if(query.start!==undefined||query.end!==undefined){
    const valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
    if(!valid(query.start)||!valid(query.end)||query.start>query.end||(Date.parse(query.end)-Date.parse(query.start))/86400000>366)throw Object.assign(new Error('Invalid reporting date range'),{status:400});
    return {start:query.start,end:query.end,label:query.start+' to '+query.end};
  }
  const now = new Date();
  const month = query.month ? Number(query.month) - 1 : now.getMonth();
  const year = query.year ? Number(query.year) : now.getFullYear();
  if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year) || year < 1900 || year > 9999) throw Object.assign(new Error('Invalid reporting period'), { status: 400 });
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  return { start: start.toISOString().slice(0,10), end: end.toISOString().slice(0,10), label: start.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) };
}

export async function monthlyStatus(req, res) {

  const schemes = await Scheme.findAll({ transaction:req.reportTransaction, include: [geography(req.query,req.user)] });
  const rows = schemes.map(s => [s.name, s.District?.Province?.name || '', s.District?.name || '', s.hectares, s.equipped_ha,s.functional_ha,s.measurement_source,s.measured_on,s.farmer_count, s.status]);
  const counts = { Functional: 0, 'Partially functional': 0, 'Non-functional': 0 };
  schemes.forEach(s => counts[s.status]++);
  return sendReport(res, req, 'Current Scheme Status Snapshot',
    ['Scheme', 'Province', 'District', 'Total hectares','Equipped ha','Functional ha','Measurement source','Measured on', 'Farmers', 'Status'], rows,
    [['Summary', 'Count'], ...Object.entries(counts)]);
}

export async function faultRepairReport(req, res) {
  const { start, end, label } = monthRange(req.query);
  const faults = await Fault.findAll({ transaction:req.reportTransaction, where: { reported_date: { [Op.between]: [start, end] } }, include: [schemeScope(req.query,req.user), FaultPart] });
  const rows = faults.map(f => [f.id, f.Scheme?.name || '', f.priority, f.status, f.reported_date, f.resolved_date || '-', f.total_cost]);
  const metrics=summarizeDashboard({faults,today:harareToday()});
  const summary=[
   ['Metric','Value'],
   ['Faults reported in period',faults.length],
   ['Currently open',metrics.totalOpenFaults],
   ['Resolved awaiting closure',metrics.awaitingClosure],
   ['Closed',faults.filter(f=>f.status==='Closed').length],
   ['Recorded cost (USD)',metrics.recordedRepairCost],
   ['Faults with recorded costs',metrics.costSamples],
   ['Basis','Reported-date cohort; current status and costs']
  ];
  return sendReport(res, req, `Fault & Repair Report - ${label}`,
    ['ID', 'Scheme', 'Priority', 'Status', 'Reported', 'Resolved', 'Cost (USD)'], rows, summary);
}

export async function equipmentConditionReport(req, res) {
  const items = await Equipment.findAll({ transaction:req.reportTransaction, include: [schemeScope(req.query,req.user)] });
  const rows = items.map(e => [e.name, e.type, e.Scheme?.name || '', e.condition, e.installation_date || '-']);
  const counts = { Good: 0, Fair: 0, Poor: 0 };
  items.forEach(e => counts[e.condition]++);
  return sendReport(res, req, 'Equipment Condition Report',
    ['Name', 'Type', 'Scheme', 'Condition', 'Installed'], rows,
    [['Condition', 'Count'], ...Object.entries(counts)]);
}

export function sendReport(res, req, title, headers, rows, summary) {
 const format=req.query.format||'json';
 if(!['json','pdf','xlsx'].includes(format))return res.status(400).json({error:'Invalid report format'});
 const filename=title.replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,120)||'DRIP_Report';
 const cell=v=>v==null?'':typeof v==='number'&&Number.isFinite(v)?v:String(v);
 const reportRows=rows.map(row=>row.map(cell)),summaryRows=summary?.map(row=>row.map(cell));
 if(format==='xlsx'){
  const wb=XLSX.utils.book_new();
  wb.Props={Title:title,Subject:'Department of Irrigation Development',Author:'DRIP'};
  const sheet=(name,data)=>{
   const ws=XLSX.utils.aoa_to_sheet(data);
   const count=data.reduce((n,r)=>Math.max(n,r.length),0);
   ws['!cols']=Array.from({length:count},(_,i)=>({wch:Math.min(55,Math.max(12,...data.slice(0,200).map(r=>String(r[i]??'').length+2)))}));
   if(data.length>1&&count)ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:data.length-1,c:count-1}})};
   XLSX.utils.book_append_sheet(wb,ws,name);
  };
  if(summaryRows?.length)sheet('Summary',summaryRows);
  sheet('Report',[headers,...reportRows]);
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition','attachment; filename="'+filename+'.xlsx"');
  res.setHeader('Cache-Control','private, no-store');
  return res.send(XLSX.write(wb,{type:'buffer',bookType:'xlsx'}));
 }
 if(format==='pdf'){
  const doc=new jsPDF({orientation:'landscape',format:'a4'});
  doc.setProperties({title,author:'DRIP',subject:'Department of Irrigation Development'});
  const table=(head,body,startY)=>autoTable(doc,{head:[head],body,startY,margin:{top:30,bottom:18,left:12,right:12},styles:{fontSize:8,overflow:'linebreak',cellPadding:2},headStyles:{fillColor:[1,39,95]},alternateRowStyles:{fillColor:[244,247,250]},showHead:'everyPage'});
  if(summaryRows?.length){table(summaryRows[0],summaryRows.slice(1),32);doc.addPage();}
  table(headers,reportRows,32);
  const pages=doc.getNumberOfPages(),width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight();
  for(let i=1;i<=pages;i++){
   doc.setPage(i);doc.setTextColor(1,39,95);doc.setFontSize(11);doc.text('DEPARTMENT OF IRRIGATION DEVELOPMENT | DRIP',12,10);
   doc.setTextColor(40,40,40);doc.setFontSize(10);doc.text(doc.splitTextToSize(title,width-24),12,17);
   doc.setDrawColor(180,190,200);doc.line(12,27,width-12,27);
   doc.setFontSize(8);doc.text('DRIP departmental report | Page '+i+' of '+pages,width-12,height-8,{align:'right'});
  }
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition','attachment; filename="'+filename+'.pdf"');
  res.setHeader('Cache-Control','private, no-store');
  return res.send(Buffer.from(doc.output('arraybuffer')));
 }
 return res.json({title,headers,rows,summary});
}
export async function maintenanceReport(req,res){
 const {start,end,label}=monthRange(req.query);
 const tasks=await MaintenanceTask.findAll({transaction:req.reportTransaction,include:[{model:Equipment,required:true,include:[schemeScope(req.query,req.user)]},{model:MaintenanceLog,required:true,where:{completed_date:{[Op.between]:[start,end]}}}]});
 const rows=tasks.flatMap(t=>(t.MaintenanceLogs||[]).map(l=>[t.Equipment?.Scheme?.name,t.Equipment?.name,t.title,l.scheduled_due_date,l.completed_date,l.next_due_date,l.notes]));
 return sendReport(res,req,'Maintenance Completion Report - '+label,['Scheme','Equipment','Task','Scheduled','Completed','Next due','Work performed'],rows,[['Metric','Value'],['Completed cycles',rows.length]]);
}
export async function inspectionReport(req,res){
 const {start,end,label}=monthRange(req.query);
 const rows=(await Inspection.findAll({transaction:req.reportTransaction,where:{review_status:'Approved',inspection_date:{[Op.between]:[start,end]}},include:[schemeScope(req.query,req.user)]})).map(i=>[i.id,i.Scheme?.name,i.Scheme?.District?.Province?.name,i.inspection_date,i.overall_condition,i.review_status,i.review_note]);
 return sendReport(res,req,'Approved Inspection Report - '+label,['ID','Scheme','Province','Date','Condition','Review status','Review note'],rows,[['Metric','Value'],['Approved inspections',rows.length]]);
}

export async function consolidatedPerformance(req,res){
 const today=harareToday(),range=monthRange(req.query);
 const period=activityPeriod({fromDate:range.start,toDate:req.query.end===undefined&&range.end>today?today:range.end},today);
 const collect=async transaction=>{
  const schemes=await Scheme.findAll({include:[geography(req.query,req.user)],transaction});
  const where={scheme_id:{[Op.in]:schemes.map(s=>s.id)}};
  const equipment=await Equipment.findAll({where,transaction});
  const faults=await Fault.findAll({where,transaction});
  const inspections=await Inspection.findAll({where,transaction});
  const tasks=await MaintenanceTask.findAll({where:{equipment_id:{[Op.in]:equipment.map(e=>e.id)}},transaction});
  const logs=await MaintenanceLog.findAll({where:{task_id:{[Op.in]:tasks.map(t=>t.id)},completed_date:{[Op.between]:[period.from,period.to]}},transaction});
  return managementReport({schemes,equipment,faults,inspections,tasks,logs,period,today});
 };
 const report=req.reportTransaction?await collect(req.reportTransaction):await sequelize.transaction({isolationLevel:'REPEATABLE READ'},collect);
 return sendReport(res,req,'Consolidated Departmental Performance - '+period.from+' to '+period.to,report.headers,report.rows,report.summary);
}

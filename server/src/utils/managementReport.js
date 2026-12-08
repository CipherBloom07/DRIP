import {summarizeDashboard} from './dashboardMetrics.js';
import {summarizeAreas} from './schemeMeasurements.js';
import {summarizeActivity} from './dashboardActivity.js';
export function managementReport({schemes=[],equipment=[],faults=[],inspections=[],tasks=[],logs=[],period,today}){
 const accepted=inspections.filter(i=>['Approved','Legacy'].includes(i.review_status));
 const s=summarizeDashboard({schemes,equipment,faults,inspections:accepted,tasks,today});
 const a=summarizeAreas(schemes);
 const p=summarizeActivity({period,schemes,faults,inspections:accepted,logs});
 return {
 headers:['Month','Faults reported','Faults resolved','Approved / legacy inspections','Maintenance cycles'],
 rows:p.months.map(m=>[m.month,m.reported,m.resolved,m.inspections,m.maintenance]),
 summary:[
 ['Indicator','Value','Basis'],
 ['Current registered schemes',s.totalSchemes,'Current registry'],
 ['Current functional schemes',s.functional,'Current registry'],
 ['Current scheme functionality (%)',s.pctFunctional,'Functional / registered schemes'],
 ['Current recorded scheme area (ha)',s.hectares,s.areaRecorded+' schemes with recorded area'],
 ['Current paired equipped hectares',a.equippedHa,a.pairedSchemes+' of '+s.totalSchemes+' schemes with sourced paired measurements'],
 ['Current paired functional hectares',a.functionalHa,'Same paired measurement population'],
 ['Current area functionality (%)',a.areaFunctionality,'Paired functional / equipped hectares'],
 ['Current equipment assets',s.totalEquipment,'Current registry'],
 ['Current equipment in good condition (%)',s.goodConditionRate,'Good / registered equipment'],
 ['Current open faults',s.totalOpenFaults,'Reported, assigned or in progress'],
 ['Current repairs awaiting closure',s.awaitingClosure,'Resolved, not closed'],
 ['Current overdue maintenance',s.overdueMaintenance,'Active tasks with past due date'],
 ['Period faults reported',p.reportedFaults,'Reported date in period'],
 ['Period faults resolved',p.resolvedFaults,'Currently resolved/closed with resolution date in period'],
 ['Period inspections',p.approvedInspections,'Approved or legacy records with inspection date in period'],
 ['Period inspection coverage (%)',p.inspectionCoverage,'Distinct inspected schemes / current registry'],
 ['Period completed maintenance cycles',p.maintenanceCycles,'Completion logs in period'],
 ['Period on-time maintenance (%)',p.onTimeRate,p.datedCycles+' completed cycles with known scheduled date'],
 ['Snapshot date',today,'Current position, not historical reconstruction'],
 ['Activity period',period.from+' to '+period.to,'Records as currently known']
 ]
 };
}

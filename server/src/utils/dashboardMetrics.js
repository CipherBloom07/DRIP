export const percentage = (n,d) => d > 0 ? Math.round(n/d*1000)/10 : null;
export function summarizeDashboard({schemes=[],equipment=[],faults=[],inspections=[],tasks=[],today}) {
  const provinceStats = Object.create(null);
  const openFaults = {Low:0,Medium:0,High:0,Critical:0};
  const equipmentCondition = {Good:0,Fair:0,Poor:0};
  const schemeStatuses = {Functional:0,'Partially functional':0,'Non-functional':0};
  const maintenance = {pending:0,overdue:0,completed:0};
  let hectares=0, areaRecorded=0, resolved=0, awaitingClosure=0, repairDays=0, repairSamples=0, recordedCost=0, costSamples=0;
  const inspected = new Set(), faultCounts = new Map();
  for(const s of schemes){
    const p=s.District?.Province?.name || 'Unclassified';
    const row=provinceStats[p] ||= {total:0,functional:0,hectares:0,areaRecorded:0};
    row.total++;
    if(Object.hasOwn(schemeStatuses,s.status)) schemeStatuses[s.status]++;
    if(s.status==='Functional')row.functional++;
    if(s.hectares!=null && s.hectares!=='' && Number.isFinite(Number(s.hectares)) && Number(s.hectares)>=0){hectares+=Number(s.hectares);areaRecorded++;row.hectares+=Number(s.hectares);row.areaRecorded++;}
  }
  for(const e of equipment)if(Object.hasOwn(equipmentCondition,e.condition))equipmentCondition[e.condition]++;
  for(const f of faults){
    faultCounts.set(f.scheme_id,(faultCounts.get(f.scheme_id)||0)+1);
    if(['Reported','Assigned','In progress'].includes(f.status) && Object.hasOwn(openFaults,f.priority))openFaults[f.priority]++;
    if(f.status==='Resolved')awaitingClosure++;
    if(['Resolved','Closed'].includes(f.status)){
      resolved++;
      if(f.resolved_date && f.reported_date){const d=(Date.parse(f.resolved_date)-Date.parse(f.reported_date))/86400000;if(Number.isFinite(d)&&d>=0){repairDays+=d;repairSamples++;}}
    }
    if(f.total_cost!=null && f.total_cost!=='' && Number.isFinite(Number(f.total_cost)) && Number(f.total_cost)>=0){recordedCost+=Number(f.total_cost);costSamples++;}
  }
  for(const i of inspections)inspected.add(i.scheme_id);
  for(const t of tasks){
    if(t.cancelled_at)continue;
    if(t.status==='Completed')maintenance.completed++;
    else if(t.due_date && t.due_date<today)maintenance.overdue++;
    else maintenance.pending++;
  }
  return {totalSchemes:schemes.length,functional:schemeStatuses.Functional,pctFunctional:percentage(schemeStatuses.Functional,schemes.length),schemeStatuses,provinceStats,hectares:areaRecorded?Math.round(hectares*100)/100:null,areaRecorded,totalEquipment:equipment.length,equipmentCondition,goodConditionRate:percentage(equipmentCondition.Good,equipment.length),openFaults,totalOpenFaults:Object.values(openFaults).reduce((a,b)=>a+b,0),awaitingClosure,totalFaults:faults.length,resolvedFaults:resolved,resolutionRate:percentage(resolved,faults.length),avgRepairDays:repairSamples?Math.round(repairDays/repairSamples*10)/10:null,repairSamples,recordedRepairCost:costSamples?Math.round(recordedCost*100)/100:null,costSamples,recurringFaultSchemes:[...faultCounts.values()].filter(n=>n>=3).length,totalInspections:inspections.length,inspectedSchemes:inspected.size,inspectionCoverage:percentage(inspected.size,schemes.length),maintenance,overdueMaintenance:maintenance.overdue};
}

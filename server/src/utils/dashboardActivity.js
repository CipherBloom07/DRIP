import {validDateOnly,harareToday} from './maintenanceDates.js';
export function activityPeriod(query={},today=harareToday()){
 const from=query.fromDate??today.slice(0,7)+'-01',to=query.toDate??today;
 if(!validDateOnly(from)||!validDateOnly(to)||from>to||to>today||(Date.parse(to)-Date.parse(from))/86400000>365)throw Object.assign(new Error('Select a valid reporting period of up to 366 days ending today or earlier'),{status:400});
 return {from,to};
}
export function summarizeActivity({period,schemes=[],faults=[],inspections=[],logs=[]}){
 const {from,to}=period;
 const within=d=>typeof d==='string'&&d>=from&&d<=to;
 const months=[];
 for(let d=new Date(from.slice(0,7)+'-01T00:00:00Z');d.toISOString().slice(0,7)<=to.slice(0,7);d.setUTCMonth(d.getUTCMonth()+1))months.push({month:d.toISOString().slice(0,7),reported:0,resolved:0,inspections:0,maintenance:0});
 const map=new Map(months.map(m=>[m.month,m]));
 const add=(d,key)=>{if(within(d))map.get(d.slice(0,7))[key]++;};
 const inspected=new Set();
 for(const f of faults){add(f.reported_date,'reported');if(['Resolved','Closed'].includes(f.status))add(f.resolved_date,'resolved');}
 for(const i of inspections){if(!['Approved','Legacy'].includes(i.review_status)||!within(i.inspection_date))continue;add(i.inspection_date,'inspections');inspected.add(i.scheme_id);}
 let onTime=0,datedCycles=0;
 for(const l of logs){if(!within(l.completed_date))continue;add(l.completed_date,'maintenance');if(validDateOnly(l.scheduled_due_date)){datedCycles++;if(l.completed_date<=l.scheduled_due_date)onTime++;}}
 const sum=k=>months.reduce((n,m)=>n+m[k],0);
 return {period,months,reportedFaults:sum('reported'),resolvedFaults:sum('resolved'),approvedInspections:sum('inspections'),maintenanceCycles:sum('maintenance'),inspectedSchemes:inspected.size,inspectionCoverage:schemes.length?Math.round(inspected.size/schemes.length*1000)/10:null,datedCycles,onTimeCycles:onTime,onTimeRate:datedCycles?Math.round(onTime/datedCycles*1000)/10:null};
}

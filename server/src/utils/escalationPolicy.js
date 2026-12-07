// Proposed departmental thresholds: elapsed calendar days in Africa/Harare.
export function escalationLevel(fault,today){
 if(fault.priority!=='Critical'||!['Reported','Assigned','In progress','Resolved'].includes(fault.status))return 0;
 const days=(Date.parse(today)-Date.parse(fault.reported_date))/86400000;
 if(!Number.isFinite(days)||days<1)return 0;
 return days>=3?2:1;
}

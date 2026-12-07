export const FREQUENCIES=['Once','Weekly','Monthly','Quarterly','Annually'];
export function validDateOnly(value){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
export function harareToday(now=new Date()){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Harare',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=k=>p.find(x=>x.type===k).value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
export function nextMaintenanceDate(completedDate,frequency){
 if(!validDateOnly(completedDate)||!FREQUENCIES.includes(frequency))throw new Error('Invalid maintenance schedule');
 if(frequency==='Once')return null;
 const d=new Date(completedDate+'T00:00:00Z');
 if(frequency==='Weekly')d.setUTCDate(d.getUTCDate()+7);
 else{
 const day=d.getUTCDate(),months={Monthly:1,Quarterly:3,Annually:12}[frequency];
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));
 }
 return d.toISOString().slice(0,10);
}

export const frequencies=['Monthly','Quarterly','Annually'];
export function completedPeriod(today,frequency){
 if(!frequencies.includes(frequency)||typeof today!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(Date.parse(today))||new Date(today).toISOString().slice(0,10)!==today)throw new Error('Invalid reporting schedule');
 const date=new Date(today+'T00:00:00Z'),year=date.getUTCFullYear(),month=date.getUTCMonth();
 const span={Monthly:1,Quarterly:3,Annually:12}[frequency];
 const boundary=Math.floor(month/span)*span;
 const start=new Date(Date.UTC(year,boundary-span,1)),end=new Date(Date.UTC(year,boundary,0));
 return {start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10)};
}

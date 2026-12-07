const known=v=>v!==null&&v!==undefined&&v!=='';
export function validateMeasurements(s){
 const fail=message=>{throw Object.assign(new Error(message),{status:400});};
 for(const k of ['hectares','equipped_ha','functional_ha'])if(known(s[k])&&(!Number.isFinite(Number(s[k]))||Number(s[k])<0))fail('Invalid area measurement');
 if(known(s.equipped_ha)&&known(s.hectares)&&Number(s.equipped_ha)>Number(s.hectares))fail('Equipped area cannot exceed total scheme area');
 if(known(s.functional_ha)&&!known(s.equipped_ha))fail('Functional area requires equipped area');
 if(known(s.functional_ha)&&Number(s.functional_ha)>Number(s.equipped_ha))fail('Functional area cannot exceed equipped area');
 if(known(s.equipped_ha)||known(s.functional_ha)){
  if(typeof s.measurement_source!=='string'||!s.measurement_source.trim())fail('Measurement source required');
  if(typeof s.measured_on!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s.measured_on)||!Number.isFinite(Date.parse(s.measured_on))||new Date(s.measured_on).toISOString().slice(0,10)!==s.measured_on||s.measured_on>new Date().toISOString().slice(0,10))fail('Valid measurement date required');
 }
}
export function summarizeAreas(schemes){
 let equipped=0,functional=0,paired=0;
 for(const s of schemes){
  if(!known(s.equipped_ha)||!known(s.functional_ha))continue;
  try{validateMeasurements(s);}catch{continue;}
  equipped+=Number(s.equipped_ha);functional+=Number(s.functional_ha);paired++;
 }
 return {pairedSchemes:paired,equippedHa:paired?Math.round(equipped*100)/100:null,functionalHa:paired?Math.round(functional*100)/100:null,areaFunctionality:equipped>0?Math.round(functional/equipped*1000)/10:null};
}
